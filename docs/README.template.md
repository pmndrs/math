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
- **[Migrating from maath](#migrating-from-maath)** — common replacements and damping differences.

## Migrating from maath

`math` is the successor to `maath`. For vector operations, pass numeric tuples and supply the output as the first argument. For springs, keep one state per animated value and reuse it across frames.

| `maath` | `math` |
| --- | --- |
| `misc.remap(value, [a, b], [c, d])` | `remap(value, a, b, c, d)` from `math`. |
| `easing.damp(object, key, target, smoothTime, delta)` | `spring.create(object[key])` once, then `spring.damp(state, target, smoothTime, delta)` from `math/time`. Copy `state.value` back to the object. |
| `easing.dampAngle` / `easing.damp3` | `spring.dampAngle` for radians and `spring3.damp` for a `Vec3` target, both from `math/time`. Expand scalar targets to `[n, n, n]` and copy Three.js vectors to and from tuples. |
| `easing.dampQ` / `easing.dampE` / `easing.dampLookAt` | Keep a rotation-aware helper. `spring4.damp` updates four components independently and gives no shortest-arc or unit-quaternion guarantee. |
| `buffer.rotate` / `buffer.lerp` | Rotate packed triplets with `vec3.transformQuat` and a reusable scratch vector. For a rotation around a center, subtract it before rotating and add it back afterward. Use scalar `lerp` for each element of a packed buffer. |
| `geometry.RoundedPlaneGeometry` | Keep the geometry in your Three.js code. `math` has no Three.js dependency. |

<Snippet source="./maath-migration.ts" select="values" />

`spring.damp` takes `smoothTime` and frame `delta` in seconds and returns the mutated state. Its spring solution can produce slightly different intermediate values from `maath`. For a demand-rendered animation, compare both distance and velocity before snapping to the target and stopping invalidation. Choose tolerances in the value's units and units per second, respectively.

<Snippet source="./maath-migration.ts" select="settle" />

`spring.damp` has no `maxSpeed` parameter. Keep a consumer-side helper if a speed cap or exact compatibility with `maath`'s damping behavior is part of your API. [drei's migration](https://github.com/pmndrs/drei/pull/2911) shows how it kept those helpers for its controls.

## Acknowledgements

- The vec*, quat*, mat* code started life as a port of mathcat, which started as a TypeScript port of glMatrix (https://glmatrix.net/)
- The simplex noise is adapted from https://github.com/josephg/noisejs
- Thank you [@kaleb](https://github.com/kaleb) for the npm package name!
