# Changelog

All notable changes to `math` are listed here. Versions follow [semver](https://semver.org); while the version is `0.x`, minor releases can include breaking changes, and those are called out first.

## 0.2.1 - Unreleased

### Fixed

- `polygon2.containsPoint` no longer returns `true` for some outside points that are level with a horizontal edge or a repeated vertex. ([#105](https://github.com/pmndrs/math/pull/105))
- `mat4.getRotation`, `mat4.decompose` and `quat2.fromMat4` return the right rotation for a matrix with a non-uniform scale. ([#116](https://github.com/pmndrs/math/pull/116))

## 0.2.0 - 2026-12-23

### Breaking

- **`EulerOrder` is a numeric enum, and `Euler` always has an order.** `Euler` is now `[x, y, z, order]` with a required order, and string orders like `'xyz'` no longer type-check. Use `EulerOrder.XYZ`, or convert with `euler.order('xyz')` and `euler.orderString(order)`. `euler.create()` is `[0, 0, 0, EulerOrder.XYZ]`. ([#79](https://github.com/pmndrs/math/pull/79))
- **`math/shapes` no longer re-exports the core types.** Import `Vec2`, `Vec3`, `Mat4` and the rest from `math`. ([#56](https://github.com/pmndrs/math/pull/56))
- **`mat2.LDU` returns nothing.** It already wrote into the `L`, `D` and `U` you pass in; it no longer allocates a tuple to return them, and it now writes every entry of all three. ([#68](https://github.com/pmndrs/math/pull/68))
- **`circle.create()` returns radius 1**, matching `sphere.create()`. It used to return radius 0. ([#92](https://github.com/pmndrs/math/pull/92))
- **`repeat` is a true floored modulo.** Results are always in `[0, length)`; it could previously return `length` itself through rounding, and lost precision for integers beyond 2^53. ([#60](https://github.com/pmndrs/math/pull/60), [#74](https://github.com/pmndrs/math/pull/74))
- **`wrapAngle` returns `[-π, π)`.** That's what it always mostly did, but its docs said `(-π, π]` and values just below π could land outside the range. ([#70](https://github.com/pmndrs/math/pull/70))

### Added

- `Const<T>`: functions accept readonly inputs, so `as const` tuples and frozen data can be passed without casts. ([#55](https://github.com/pmndrs/math/pull/55))
- `math/view`: every core function again, over views into packed arrays. A `View<T>` is `{ array, offset }`, so `vec3.add(p, p, v)` reads and writes tuples stored side by side in one buffer without copying them out. Generated from `src/core` by `pnpm generate`. ([#96](https://github.com/pmndrs/math/pull/96))
- `wrap(value, min, max)`, which loops a value into `[min, max)`. ([#70](https://github.com/pmndrs/math/pull/70))
- `smoothstep` and `smootherstep`, in GLSL argument order. Equal edges give a step instead of `NaN`. ([#61](https://github.com/pmndrs/math/pull/61), [#65](https://github.com/pmndrs/math/pull/65))
- `euler.clone` and `euler.copy`. ([#62](https://github.com/pmndrs/math/pull/62))
- `quat.targetTo`, the rotation that looks from `eye` toward `target`. ([#69](https://github.com/pmndrs/math/pull/69))
- `mat4.perspectiveReverseZ`, a reverse-Z `[0, 1]` projection where `far` can be `Infinity`. ([#78](https://github.com/pmndrs/math/pull/78))
- `vec2.bezier` and `vec2.hermite`. ([#90](https://github.com/pmndrs/math/pull/90))
- `easing.hermite(t, startSlope, endSlope)` for cubic easing with adjustable endpoint slopes. ([#97](https://github.com/pmndrs/math/pull/97))
- `random.inCircle` and `random.inSphere`. ([#64](https://github.com/pmndrs/math/pull/64))
- `circle.setFromPoints` and `sphere.setFromPoints`. ([#66](https://github.com/pmndrs/math/pull/66))
- `clone`, `copy`, `set`, `exactEquals`, `equals`, `expandByPoint`, `union` and `containsPoint` for `circle` and `sphere`, plus `circle.intersectsCircle` and `sphere.intersectsSphere`. ([#77](https://github.com/pmndrs/math/pull/77))
- `box3.corners`, in the same order as `frustum.corners`. ([#89](https://github.com/pmndrs/math/pull/89))

### Fixed

- `plane3.transform` is correct under non-uniform scale, a zero scale on one axis, and perspective; it used to transform the normal as a direction. ([#98](https://github.com/pmndrs/math/pull/98), [#100](https://github.com/pmndrs/math/pull/100))
- `remapClamp` clamps correctly when the output range is inverted (`outLow > outHigh`); it used to return `outLow` for every input. ([#88](https://github.com/pmndrs/math/pull/88))
- `quat.getAngle` and `quat.getAxisAngle` no longer return `NaN` when rounding pushes their `acos` input just past 1. ([#86](https://github.com/pmndrs/math/pull/86))
- `vec3.slerp` returns the shared direction instead of `NaN` when both inputs are equal. ([#83](https://github.com/pmndrs/math/pull/83))
- `polar` and `spherical` `normalize` keep a radius of 0 at 0 instead of setting it to 1. ([#63](https://github.com/pmndrs/math/pull/63))

### Performance

- Faster `remapClamp`, with identical results. ([#91](https://github.com/pmndrs/math/pull/91))
- Faster springs and `simplex2d`, with identical results. ([#85](https://github.com/pmndrs/math/pull/85))
- Faster `round`, with identical results. ([#76](https://github.com/pmndrs/math/pull/76))
- Faster `wrapAngle` and `deltaAngle`. ([#73](https://github.com/pmndrs/math/pull/73), [#75](https://github.com/pmndrs/math/pull/75))
- Faster `euler` operations with the numeric order. ([#79](https://github.com/pmndrs/math/pull/79))
- `vec3.rotateX`/`Y`/`Z`, `quat.fromMat4`, `mat4.fromQuat2` and `mat4.getRotation` no longer allocate per call. ([#54](https://github.com/pmndrs/math/pull/54), [#67](https://github.com/pmndrs/math/pull/67))

## 0.1.0 - 2026-09-11

The first release as `math`. See the [release notes](https://github.com/pmndrs/math/releases/tag/math%400.1.0).
