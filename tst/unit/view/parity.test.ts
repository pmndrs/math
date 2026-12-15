import { describe, expect, it, vi } from 'vitest';
import { findStale, generate, type ViewManifestValue } from '../../../scripts/generate-view.mjs';
import * as core from '../../../src';
import { mulberry32 } from '../../../src/random';
import * as views from '../../../src/view';

const { files, manifest } = generate();

type Fn = (...args: unknown[]) => unknown;
type AnyView = { array: unknown[]; offset: number };

/** Elements either side of a view's tuple, there to catch a write outside it. */
const PAD = 3;
const GUARD = 12345.5;

const rng = mulberry32.create(1);
const float = () => mulberry32.sample(rng) * 4 - 2;
const int = (max: number) => Math.floor(mulberry32.sample(rng) * max);

function isEuler(parameter: ViewManifestValue): boolean {
    return parameter.type === 'Euler' || parameter.type.includes('order:');
}

/** A value for a parameter, the same one for both forms. Whole numbers suit indices and orders. */
function value(parameter: ViewManifestValue, whole: boolean): unknown {
    const number = () => (whole ? int(3) : float());
    if (parameter.kind === 'tuple') {
        const tuple = Array.from({ length: parameter.length! }, float);
        if (isEuler(parameter)) tuple[3] = int(6);
        return tuple;
    }
    if (parameter.kind === 'number') return number();
    if (parameter.type === 'EulerOrder') return int(6);
    if (parameter.type === 'EulerOrderString') return core.euler.orderString(int(6));
    if (parameter.type.endsWith('ArrayLike<number>')) return Array.from({ length: 8 }, float);
    if (parameter.type.includes('upDegrees')) {
        return { upDegrees: 40 + number(), downDegrees: 35 + number(), leftDegrees: 30 + number(), rightDegrees: 45 + number() };
    }
    throw new Error(`no test value for a parameter of type ${parameter.type}`);
}

function toView(tuple: unknown[]): AnyView {
    const offset = PAD + int(4);
    const array = new Array(offset + tuple.length + PAD).fill(GUARD);
    for (let i = 0; i < tuple.length; i++) array[offset + i] = tuple[i];
    return { array, offset };
}

function read(view: AnyView, length: number): unknown[] {
    return view.array.slice(view.offset, view.offset + length);
}

function call(fn: Fn, args: unknown[]): unknown {
    // Both forms draw the same sequence from Math.random
    const random = mulberry32.create(7);
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => mulberry32.sample(random));
    try {
        return fn(...args);
    } finally {
        spy.mockRestore();
    }
}

/**
 * Calls both forms with the same input and expects the same result, the same elements in every
 * tuple afterward, and nothing written outside a view. `aliased` names two parameters that
 * receive one tuple. `shared` passes them one view, otherwise two views of the same elements.
 */
function compare(module: string, name: string, whole: boolean, aliased?: [number, number], shared = false): void {
    const { parameters, returns } = manifest[module][name];
    const tupleArgs = parameters.map((parameter) => value(parameter, whole));
    if (aliased) {
        const tuple = tupleArgs[aliased[0]] as number[];
        if (isEuler(parameters[aliased[1]])) tuple[3] = int(6);
        tupleArgs[aliased[1]] = tuple;
    }

    const viewArgs = tupleArgs.map((arg, i) => {
        if (parameters[i].kind === 'tuple') return toView(arg as unknown[]);
        return Array.isArray(arg) ? arg.slice() : arg;
    });
    if (aliased) {
        const first = viewArgs[aliased[0]] as AnyView;
        viewArgs[aliased[1]] = shared ? first : { array: first.array, offset: first.offset };
    }

    const expected = call((core as any)[module][name], tupleArgs);
    const actual = call((views as any)[module][name], viewArgs);

    const returned = tupleArgs.indexOf(expected);
    if (returned !== -1 && typeof expected === 'object') {
        expect(actual).toBe(viewArgs[returned]);
    } else if (returns.kind === 'tuple') {
        expect(read(actual as AnyView, returns.length!)).toEqual(expected);
    } else {
        expect(actual).toEqual(expected);
    }

    parameters.forEach((parameter, i) => {
        if (parameter.kind !== 'tuple') {
            expect(viewArgs[i]).toEqual(tupleArgs[i]);
            return;
        }
        const view = viewArgs[i] as AnyView;
        const tuple = tupleArgs[i] as unknown[];
        expect(read(view, tuple.length)).toEqual(tuple);
        const outside = [...view.array.slice(0, view.offset), ...view.array.slice(view.offset + tuple.length)];
        expect(outside.every((element) => element === GUARD)).toBe(true);
    });
}

describe('math/view', () => {
    it('is up to date with src/core, or needs pnpm generate', () => {
        expect(findStale(files)).toEqual([]);
    });

    for (const module of Object.keys(manifest)) {
        describe(module, () => {
            for (const [name, { parameters }] of Object.entries(manifest[module])) {
                it(`${name} matches math`, () => {
                    for (let round = 0; round < 6; round++) compare(module, name, round % 2 === 0);

                    // The same tuple as two operands, where one of them is written
                    for (let i = 0; i < parameters.length; i++) {
                        for (let j = i + 1; j < parameters.length; j++) {
                            const a = parameters[i];
                            const b = parameters[j];
                            if (a.kind !== 'tuple' || b.kind !== 'tuple' || a.length !== b.length) continue;
                            if (a.readonly && b.readonly) continue;
                            compare(module, name, false, [i, j], true);
                            compare(module, name, false, [i, j], false);
                        }
                    }
                });
            }
        });
    }
});
