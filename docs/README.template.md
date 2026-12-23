<p align="center">
  <img src="./assets/readme-header.gif" alt="npm i math, surrounded by softly shimmering stars" width="100%" />
</p>

# math

Math is the playful web's math engine.

- **High performance**: allocation-free, monomorphic, benchmarked
- **Tiny**: mean and lean, tree-shakable, only pay for what you use
- **Portable**: interops with WebGL, WebGPU, Wasm, your favourite renderer, more.
- **Data-oriented**: data-in, data-out functions over caller-owned data, without owning the data lifecycle.

```sh
> npm install math
> npx skills add pmndrs/math --skill math
```

## What's inside

<ApiGroups />

## Quick Start

<Snippet source="./quick-start.ts" select="core" />

The library is grouped by domain behind subpath entrypoints. All APIs are highly tree-shakeable, only pay for what you use:

<Snippet source="./modules.ts" select="modules" />

## Packed data

Tuples that sit side by side in one array, like an instanced attribute or a table column, can be used directly. `math/view` has every core function taking views in place of tuples:

<Snippet source="./view.ts" select="view" />

Keep a view for the length of a walk and move it by writing `offset`. Use `vec3.create()` and friends from `math/view` for scratch values and constants, which return a view over an array of their own.

## Skill

Math has a skill that teaches your agent how to get the most out of it. The skill gives direction on how to design efficient, optimized and data-oriented JS code, outline common gotchas and provide some code examples that optimize memory. Try your agent with `/math` and see how its performance compares.

## Examples

[Explore the gallery →](https://pmndrs.github.io/math/examples/)

<Examples />

## Documentation

- **[API.md](./API.md)** — every export with its signature and a one-line description, grouped by module. Flat and greppable, so it's easy to search or hand to an AI coding assistant.
- **[Online API docs](https://pmndrs.github.io/math/docs/)** — the full typedoc reference, with search and cross-links.
- **[What's inside](#whats-inside)** — jump straight to a module or namespace.

## Acknowledgements

- The vec*, quat*, mat* code started life as a port of mathcat, which started as a TypeScript port of glMatrix (https://glmatrix.net/)
- The simplex noise is adapted from https://github.com/josephg/noisejs
- Thank you [@kaleb](https://github.com/kaleb) for the npm package name!
