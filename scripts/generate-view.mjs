// Generates the math/view entry point from src/core.
//
// A view is { array, offset }: a tuple that lives inside a larger packed array. Every core module
// that declares a tuple type gets a sibling in src/view with the same functions, where each tuple
// operand is a view and each `tuple[i]` becomes `array[offset + i]`.
//
// A function too large for V8 to inline is emitted in two parts: a small function that reads each
// view's array and offset, and a body that takes them as arguments. The small one inlines into
// its caller, where the class of the view is known. Read inside the large body, objects of many
// classes, such as one cursor class per ECS field, would make every one of those reads slow.
//
// The transform is driven by the type checker and refuses to emit anything it cannot account for.
// Every tuple typed expression must be used in a way listed in checkUsage, so a new pattern in
// core fails generation with a location, never silently produces a wrong body.
//
//   node scripts/generate-view.mjs          writes src/view
//   node scripts/generate-view.mjs --check  exits 1 when src/view is out of date

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const coreDir = path.join(root, 'src/core');
const viewDir = path.join(root, 'src/view');

/**
 * Builds every generated file in memory.
 * `files` maps a file name in src/view to its source.
 * `manifest` describes each exported function, for tests that call both forms with the same input.
 */
export function generate() {
    const configPath = path.join(root, 'tsconfig.json');
    const config = ts.parseJsonConfigFileContent(ts.readConfigFile(configPath, ts.sys.readFile).config, ts.sys, root);
    const coreFiles = fs
        .readdirSync(coreDir)
        .filter((name) => name.endsWith('.ts') && name !== 'index.ts')
        .map((name) => path.join(coreDir, name));
    const program = ts.createProgram(coreFiles, config.options);
    const checker = program.getTypeChecker();

    // A module is generated when it declares a tuple type. The rest are imported from core.
    const tupleAliases = new Map();
    const modules = [];
    for (const file of coreFiles) {
        const source = program.getSourceFile(file);
        const name = path.basename(file, '.ts');
        let declaresTuple = false;
        for (const statement of source.statements) {
            if (ts.isTypeAliasDeclaration(statement) && ts.isTupleTypeNode(statement.type)) {
                tupleAliases.set(statement.name.text, name);
                declaresTuple = true;
            }
        }
        if (declaresTuple) modules.push({ name, source });
    }
    const generated = new Set(modules.map((module) => module.name));

    const errors = [];
    const files = new Map();
    const manifest = {};
    for (const module of modules) {
        files.set(`${module.name}.ts`, generateModule(module, { checker, tupleAliases, generated, errors }));
        manifest[module.name] = describeModule(module, checker);
    }
    if (errors.length > 0) {
        throw new Error(`generate-view: ${errors.length} unsupported tuple uses\n${errors.join('\n')}`);
    }
    files.set('index.ts', generateIndex(modules, tupleAliases));
    for (const [name, content] of files) files.set(name, format(name, content));
    return { files, manifest };
}

function generateModule({ name, source }, { checker, tupleAliases, generated, errors }) {
    const text = source.text;
    const taken = collectIdentifiers(source);
    /** Hoisted `.array` and `.offset` locals for the function being rendered, innermost last. */
    const scopes = [];
    /** Local names handed out inside the outermost function being rendered. */
    const allocated = new Set();

    const fail = (node, message) => {
        const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
        const snippet = node.getText(source).split('\n')[0].slice(0, 80);
        errors.push(`  src/core/${name}.ts:${line + 1}:${character + 1} ${message}: ${snippet}`);
    };

    const isTuple = (node) => isTupleType(checker, checker.getTypeAtLocation(node));

    /** Looks through parentheses and assertions to the node that decides how a value is used. */
    const usageOf = (node) => {
        let child = node;
        let parent = node.parent;
        while (ts.isParenthesizedExpression(parent) || ts.isAsExpression(parent) || ts.isNonNullExpression(parent)) {
            child = parent;
            parent = parent.parent;
        }
        return { child, parent };
    };

    /** A view moves around whole. These are the only places a tuple typed value may appear. */
    const checkUsage = (node) => {
        const { child, parent } = usageOf(node);
        if (ts.isReturnStatement(parent) || ts.isExpressionStatement(parent)) return;
        if (ts.isVariableDeclaration(parent) && parent.initializer === child) return;
        if (ts.isArrowFunction(parent) && parent.body === child) return;
        if (ts.isCallExpression(parent)) {
            const index = parent.arguments.indexOf(child);
            const parameter = checker.getResolvedSignature(parent)?.parameters[index];
            if (parameter && isTupleType(checker, checker.getTypeOfSymbolAtLocation(parameter, parent))) return;
            fail(node, 'tuple passed to a parameter that is not a tuple');
            return;
        }
        fail(node, `tuple used in ${ts.SyntaxKind[parent.kind]}`);
    };

    const isDeclarationName = (node) => {
        const parent = node.parent;
        return (
            ((ts.isParameter(parent) ||
                ts.isVariableDeclaration(parent) ||
                ts.isFunctionDeclaration(parent) ||
                ts.isPropertyAccessExpression(parent) ||
                ts.isPropertyAssignment(parent) ||
                ts.isBindingElement(parent)) &&
                parent.name === node) ||
            ts.isImportSpecifier(parent) ||
            ts.isNamespaceImport(parent)
        );
    };

    const unusedName = (base) => {
        let candidate = base;
        while (taken.has(candidate) || allocated.has(candidate)) candidate += '_';
        allocated.add(candidate);
        return candidate;
    };

    /**
     * Returns the expressions for a view's array and offset. A parameter, or a const declared
     * outside the function, cannot change during the call, so its two fields are read once into
     * locals at the top. Anything else reads the fields where it is used.
     */
    const parts = (node) => {
        if (!ts.isIdentifier(node)) {
            fail(node, 'tuple access on an expression that is not a plain name');
            return { array: 'undefined', offset: '0' };
        }
        const inline = { array: `${node.text}.array`, offset: `${node.text}.offset` };
        const scope = scopes[scopes.length - 1];
        const symbol = checker.getSymbolAtLocation(node);
        const declaration = symbol?.valueDeclaration;
        if (!scope || !declaration) return inline;

        const declaredTuple = isTupleType(checker, checker.getTypeOfSymbolAtLocation(symbol, declaration));
        const inside = declaration.pos >= scope.owner.body.pos && declaration.end <= scope.owner.body.end;
        const isConst = ts.isVariableDeclaration(declaration) && (declaration.parent.flags & ts.NodeFlags.Const) !== 0 && !inside;
        if (!declaredTuple || !(ts.isParameter(declaration) || isConst)) {
            scopes[0].whole.add(symbol);
            return inline;
        }

        // A nested function reads the fields of the view itself
        if (scope !== scopes[0]) scopes[0].whole.add(symbol);
        let hoisted = scope.hoisted.get(symbol);
        if (!hoisted) {
            hoisted = {
                name: node.text,
                array: unusedName(`${node.text}Array`),
                offset: unusedName(`${node.text}Offset`),
                declaration,
            };
            scope.hoisted.set(symbol, hoisted);
        }
        return hoisted;
    };

    /** Notes a name used as a value, which a split body must then still be given. */
    const noteWhole = (node) => {
        const symbol = ts.isShorthandPropertyAssignment(node.parent)
            ? checker.getShorthandAssignmentValueSymbol(node.parent)
            : checker.getSymbolAtLocation(node);
        if (symbol) scopes[0].whole.add(symbol);
    };

    /** Renders a function body and returns it with the views it reads once, in parameter order. */
    const renderBody = (block) => {
        scopes.push({ owner: block.parent, hoisted: new Map(), whole: new Set() });
        const body = stitch(block);
        const { hoisted, whole } = scopes.pop();
        if (scopes.length === 0) allocated.clear();
        const parameters = block.parent.parameters.map((parameter) => parameter.name.getText(source));
        const ordered = [...hoisted.values()].sort((a, b) => rank(parameters, a.name) - rank(parameters, b.name));
        return { body, hoisted: ordered, whole };
    };

    const readLines = (hoisted) =>
        hoisted.flatMap((view) => [`const ${view.array} = ${view.name}.array;`, `const ${view.offset} = ${view.name}.offset;`]);

    /**
     * Renders a top level function. One too large to inline becomes a small function that reads
     * its views and a body that is handed each array and offset. The body first turns each offset
     * into an integer. Without that, arithmetic on an offset passed in is slower than on one read
     * from a field.
     */
    const renderFunction = (node) => {
        let head = '';
        let position = node.getStart(source);
        ts.forEachChild(node, (child) => {
            if (child === node.body) return;
            head += text.slice(position, child.getStart(source)) + render(child);
            position = child.end;
        });
        head += text.slice(position, node.body.getStart(source));

        const { body, hoisted, whole } = renderBody(node.body);
        const passed = hoisted.filter((view) => view.declaration.parent === node);
        const plain = node.parameters.every(
            (parameter) => ts.isIdentifier(parameter.name) && !parameter.dotDotDotToken && parameter.type,
        );
        const required = passed.every((view) => !view.declaration.questionToken && !view.declaration.initializer);
        if (!isTooLargeToInline(node.body) || passed.length === 0 || node.typeParameters || !plain || !required) {
            return hoisted.length === 0 ? head + body : `${head}{\n${readLines(hoisted).join('\n')}${body.slice(1)}`;
        }

        let name = `${node.name.text}At`;
        while (taken.has(name)) name += '_';
        taken.add(name);

        const parameters = [];
        const values = [];
        for (const parameter of node.parameters) {
            const local = parameter.name.text;
            const type = renderType(parameter.type);
            if (whole.has(checker.getSymbolAtLocation(parameter.name))) {
                parameters.push(`${local}: ${type}${parameter.questionToken ? ' | undefined' : ''}`);
                values.push(local);
            }
            const view = passed.find((entry) => entry.declaration === parameter);
            if (!view) continue;
            parameters.push(`${view.array}: (${type})['array']`, `${view.offset}: number`);
            values.push(`${local}.array`, `${local}.offset`);
        }
        const lines = [
            ...passed.map((view) => `${view.offset} = ${view.offset} | 0;`),
            ...readLines(hoisted.filter((view) => !passed.includes(view))),
        ];
        const result = node.type ? `: ${renderType(node.type)}` : '';
        return [
            `${head}{\nreturn ${name}(${values.join(', ')});\n}`,
            `function ${name}(${parameters.join(', ')})${result} {\n${lines.join('\n')}${body.slice(1)}`,
        ].join('\n\n');
    };

    const renderIndex = (offset, argument) => {
        if (ts.isNumericLiteral(argument)) return argument.text === '0' ? offset : `${offset} + ${argument.text}`;
        const simple = ts.isIdentifier(argument) || (ts.isBinaryExpression(argument) && isArithmetic(argument));
        const rendered = render(argument);
        return `${offset} + ${simple ? rendered : `(${rendered})`}`;
    };

    /** Renders a node from its source text, replacing only the children that change. */
    const stitch = (node) => {
        let out = '';
        let position = node.getStart(source);
        ts.forEachChild(node, (child) => {
            out += text.slice(position, child.getStart(source)) + render(child);
            position = child.end;
        });
        return out + text.slice(position, node.end);
    };

    const renderType = (node) => {
        if (ts.isTupleTypeNode(node)) fail(node, 'tuple type written inline, name it in core first');
        if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName) && tupleAliases.has(node.typeName.text)) {
            return `View<${node.typeName.text}>`;
        }
        let out = '';
        let position = node.getStart(source);
        ts.forEachChild(node, (child) => {
            out +=
                text.slice(position, child.getStart(source)) + (ts.isTypeNode(child) ? renderType(child) : child.getText(source));
            position = child.end;
        });
        return out + text.slice(position, node.end);
    };

    const render = (node) => {
        if (ts.isTypeNode(node)) return renderType(node);

        // tuple[i] reads and writes array[offset + i]
        if (ts.isElementAccessExpression(node) && isTuple(node.expression)) {
            const view = parts(node.expression);
            return `${view.array}[${renderIndex(view.offset, node.argumentExpression)}]`;
        }

        // A tuple literal becomes a view over an array of its own
        if (ts.isArrayLiteralExpression(node)) {
            const contextual = checker.getContextualType(node);
            if (contextual && isTupleType(checker, contextual)) {
                checkUsage(node);
                const literal = `{ array: ${stitch(node)}, offset: 0 }`;
                return ts.isArrowFunction(node.parent) && node.parent.body === node ? `(${literal})` : literal;
            }
        }

        // Two views are the same tuple when they address the same elements
        if (ts.isBinaryExpression(node) && isTuple(node.left) && isTuple(node.right)) {
            const kind = node.operatorToken.kind;
            const same = kind === ts.SyntaxKind.EqualsEqualsEqualsToken;
            if (!same && kind !== ts.SyntaxKind.ExclamationEqualsEqualsToken) {
                fail(node, 'tuples combined with an operator other than === or !==');
                return node.getText(source);
            }
            const left = parts(node.left);
            const right = parts(node.right);
            return same
                ? `(${left.array} === ${right.array} && ${left.offset} === ${right.offset})`
                : `(${left.array} !== ${right.array} || ${left.offset} !== ${right.offset})`;
        }

        // A function body opens with the locals its views were hoisted into
        if (ts.isFunctionDeclaration(node) && node.parent === source && node.body) return renderFunction(node);
        if (ts.isBlock(node) && ts.isFunctionLike(node.parent) && node.parent.body === node) {
            const { body, hoisted } = renderBody(node);
            return hoisted.length === 0 ? body : `{\n${readLines(hoisted).join('\n')}${body.slice(1)}`;
        }

        if (scopes.length > 0 && ts.isIdentifier(node) && !isDeclarationName(node)) noteWhole(node);
        if (ts.isExpression(node) && !isDeclarationName(node) && isTuple(node)) checkUsage(node);
        return stitch(node);
    };

    const imports = [];
    const addImport = (specifier, name, typeOnly) => {
        let group = imports.find((entry) => entry.specifier === specifier && entry.typeOnly === typeOnly);
        if (!group) {
            group = { specifier, typeOnly, names: new Set() };
            imports.push(group);
        }
        group.names.add(name);
    };
    const namespaces = [];
    addImport('./view', 'View', true);

    let body = '';
    for (const statement of source.statements) {
        const leading = text.slice(statement.getFullStart(), statement.getStart(source));

        if (ts.isImportDeclaration(statement)) {
            const from = statement.moduleSpecifier.text.replace('./', '');
            const bindings = statement.importClause.namedBindings;
            if (ts.isNamespaceImport(bindings)) {
                namespaces.push(`import * as ${bindings.name.text} from '${generated.has(from) ? './' : '../core/'}${from}';`);
                continue;
            }
            // Named imports are types, enums and scalar helpers. Functions that take tuples are
            // always reached through a namespace, which resolves to the generated sibling.
            for (const element of bindings.elements) {
                const target = checker.getAliasedSymbol(checker.getSymbolAtLocation(element.name));
                const declaration = target.declarations[0];
                if (generated.has(from) && (ts.isFunctionDeclaration(declaration) || ts.isVariableDeclaration(declaration))) {
                    fail(element, 'named import of a value from a generated module');
                }
                if (element.propertyName) fail(element, 'renamed import');
                addImport(`../core/${from}`, element.name.text, statement.importClause.isTypeOnly || element.isTypeOnly);
            }
            continue;
        }

        // Types and enums have one definition, in core
        if (ts.isTypeAliasDeclaration(statement) || ts.isEnumDeclaration(statement) || ts.isInterfaceDeclaration(statement)) {
            const exported = statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
            if (!exported) {
                body += leading + render(statement);
                continue;
            }
            const local = statement.name.text;
            const isType = !ts.isEnumDeclaration(statement);
            addImport(`../core/${name}`, local, isType);
            if (!tupleAliases.has(local)) body += `\n\nexport ${isType ? 'type ' : ''}{ ${local} };`;
            continue;
        }

        body += leading + render(statement);
    }

    const header = imports
        .sort((a, b) => a.specifier.localeCompare(b.specifier) || Number(b.typeOnly) - Number(a.typeOnly))
        .map(
            (group) =>
                `import ${group.typeOnly ? 'type ' : ''}{ ${[...group.names].sort().join(', ')} } from '${group.specifier}';`,
        )
        .concat(namespaces.sort())
        .join('\n');
    return `// Generated by scripts/generate-view.mjs from src/core/${name}.ts. Do not edit.\n\n${header}\n\n${body.trimStart()}\n`;
}

function generateIndex(modules, tupleAliases) {
    const lines = [
        '// Generated by scripts/generate-view.mjs. Do not edit.',
        '',
        "export type { Const } from '../core/const';",
        "export type { MutableArrayLike } from '../core/arrays';",
        "export * from './view';",
    ];
    for (const { name } of modules) {
        const types = [...tupleAliases].filter(([, owner]) => owner === name).map(([alias]) => alias);
        lines.push('', `export * as ${name} from './${name}';`, `export type { ${types.join(', ')} } from '../core/${name}';`);
    }
    return `${lines.join('\n')}\n`;
}

/** Lists the exported functions of a core module with the kind of every parameter. */
function describeModule({ source }, checker) {
    const functions = {};
    const describe = (type, declared) => {
        if (isTupleType(checker, type)) {
            // A parameter that takes tuples of several lengths is described by the first
            const { fixedLength, readonly } = (type.isUnion() ? type.types[0] : type).target;
            return { kind: 'tuple', length: fixedLength, readonly, type: declared };
        }
        if (type.flags & ts.TypeFlags.NumberLike) return { kind: 'number', type: declared };
        if (type.flags & ts.TypeFlags.BooleanLike) return { kind: 'boolean', type: declared };
        if (type.flags & ts.TypeFlags.Void) return { kind: 'void', type: declared };
        return { kind: 'other', type: declared };
    };
    for (const symbol of checker.getExportsOfModule(checker.getSymbolAtLocation(source))) {
        if (!(symbol.flags & ts.SymbolFlags.Value)) continue;
        const type = checker.getTypeOfSymbolAtLocation(symbol, source);
        const signature = type.getCallSignatures()[0];
        if (!signature) continue;
        functions[symbol.name] = {
            parameters: signature.parameters.map((parameter) => {
                const parameterType = checker.getTypeOfSymbolAtLocation(parameter, source);
                return { name: parameter.name, ...describe(parameterType, checker.typeToString(parameterType)) };
            }),
            returns: describe(signature.getReturnType(), checker.typeToString(signature.getReturnType())),
        };
    }
    return functions;
}

/** True for a tuple and for a union of tuples, such as a parameter that takes a Quat or a Quat2. */
function isTupleType(checker, type) {
    if (type.isUnion()) return type.types.every((member) => isTupleType(checker, member));
    return checker.isTupleType(type);
}

function collectIdentifiers(source) {
    const names = new Set();
    const visit = (node) => {
        if (ts.isIdentifier(node)) names.add(node.text);
        ts.forEachChild(node, visit);
    };
    visit(source);
    return names;
}

function isArithmetic(node) {
    const kind = node.operatorToken.kind;
    return (
        kind === ts.SyntaxKind.PlusToken ||
        kind === ts.SyntaxKind.MinusToken ||
        kind === ts.SyntaxKind.AsteriskToken ||
        kind === ts.SyntaxKind.SlashToken
    );
}

/**
 * V8 does not inline a function whose bytecode is over 460 bytes. This estimates that from the
 * source by counting element accesses and operators once and calls twice, and 75 is where the
 * limit falls across the functions in core.
 */
function isTooLargeToInline(body) {
    let size = 0;
    const visit = (node) => {
        if (ts.isElementAccessExpression(node) || ts.isBinaryExpression(node) || ts.isPrefixUnaryExpression(node)) size++;
        if (ts.isCallExpression(node)) size += 2;
        ts.forEachChild(node, visit);
    };
    visit(body);
    return size >= 75;
}

function rank(parameters, name) {
    const index = parameters.indexOf(name);
    return index === -1 ? parameters.length : index;
}

/** Generated source goes through the project formatter so `pnpm format` leaves it untouched. */
function format(name, content) {
    const result = spawnSync(
        path.join(root, 'node_modules/.bin/biome'),
        ['format', `--stdin-file-path=${path.join('src/view', name)}`],
        { cwd: root, input: content, encoding: 'utf8' },
    );
    if (result.status !== 0) throw new Error(`generate-view: biome failed on ${name}\n${result.stderr}`);
    return result.stdout;
}

/** Names the generated files whose copy in src/view differs from what core now generates. */
export function findStale(files) {
    return [...files.keys()].filter((name) => {
        const target = path.join(viewDir, name);
        return !fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== files.get(name);
    });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { files } = generate();
    const stale = findStale(files);
    if (process.argv.includes('--check')) {
        if (stale.length > 0) {
            console.error(`src/view is out of date, run pnpm generate: ${stale.join(', ')}`);
            process.exit(1);
        }
        console.log('src/view is up to date');
    } else {
        for (const name of stale) fs.writeFileSync(path.join(viewDir, name), files.get(name));
        console.log(`wrote ${stale.length} of ${files.size} files to src/view`);
    }
}
