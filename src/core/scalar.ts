export const EPSILON = 0.000001;

/**
 * Symmetric round
 * see https://www.npmjs.com/package/round-half-up-symmetric#user-content-detailed-background
 *
 * @param a value to round
 */
export function round(a: number): number {
    return Math.sign(a) * Math.round(Math.abs(a));
}

/**
 * Tests whether or not the arguments have approximately the same value, within an absolute
 * or relative tolerance of glMatrix.EPSILON (an absolute tolerance is used for values less
 * than or equal to 1.0, and a relative tolerance is used for larger values)
 *
 * @param a The first number to test.
 * @param b The second number to test.
 * @returns True if the numbers are approximately equal, false otherwise.
 */
export function equals(a: number, b: number, epsilon = EPSILON): boolean {
    return Math.abs(a - b) <= epsilon * Math.max(1.0, Math.abs(a), Math.abs(b));
}

/**
 * Ease-in-out, goes to -Infinite before 0 and Infinite after 1
 *
 * https://www.desmos.com/calculator/vsnmlaljdu
 *
 * @param t
 * @returns
 */
export function fade(t: number) {
    return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 *
 * Returns the result of linearly interpolating between input A and input B by input T.
 *
 * @param v0
 * @param v1
 * @param t
 * @returns
 */
export function lerp(v0: number, v1: number, t: number) {
    return v0 * (1 - t) + v1 * t;
}

/**
 *
 * Quadratic interpolation through three values using Lagrange interpolation.
 * Passes through v0 at t=0, v1 at t=0.5, and v2 at t=1.
 *
 * @param v0 value at t=0
 * @param v1 value at t=0.5
 * @param v2 value at t=1
 * @param t
 * @returns
 */
export function lagrange(v0: number, v1: number, v2: number, t: number) {
    return 2 * (t - 1) * (t - 0.5) * v0 - 4 * (t - 1) * t * v1 + 2 * (t - 0.5) * t * v2;
}

/**
 *
 * Binomial coefficient, "n choose k": the number of ways to choose k items
 * from a set of n without order or repetition.
 *
 * @param n total number of items
 * @param k number of items to choose
 * @returns the binomial coefficient, or 0 when k is out of range
 */
export function binomial(n: number, k: number): number {
    if (k < 0 || k > n) return 0;
    // C(n, k) === C(n, n - k), so iterate over the smaller of the two
    const j = Math.min(k, n - k);
    let coeff = 1;
    // interleave multiply/divide to keep intermediates small and integer-exact
    for (let i = 0; i < j; i++) {
        coeff = (coeff * (n - i)) / (i + 1);
    }
    return Math.round(coeff);
}

/**
 * Clamp a value between min and max
 */
export const clamp = (value: number, min: number, max: number): number => {
    return Math.max(min, Math.min(max, value));
};

/**
 * Loops `t` so that it wraps into the range `[0, length)`.
 *
 * Unlike the `%` operator (a remainder), this is a true floored modulo, so
 * negative `t` wraps to a positive value: `repeat(-1, 3) === 2`.
 *
 * A value already inside the range is returned unchanged, bit for bit.
 *
 * Based on https://github.com/angus-c/just/blob/master/packages/number-modulo/index.mjs
 */
export function repeat(t: number, length: number): number {
    if (length === Infinity || length === -Infinity) return Number.NaN;
    let r = t % length;
    if (r !== 0 && r < 0 !== length < 0) r += length;
    if (r === length) return 0;
    return r + 0;
}

/**
 * Wraps `value` into the range `[min, max)`, looping around at either end.
 * `repeat` is the `min = 0` special case. Expects `min < max`.
 *
 * A value already inside the range is returned unchanged, bit for bit.
 *
 * @example
 * ```ts
 * wrap(370, 0, 360)          // 10
 * wrap(-10, 0, 360)          // 350
 * wrap(4, -Math.PI, Math.PI) // 4 - 2π
 * ```
 *
 * Inspired by Godot's `wrapf`: https://godot-rust.github.io/docs/gdext/master/godot/global/fn.wrapf.html
 */
export function wrap(value: number, min: number, max: number): number {
    if (value >= min && value < max) return value;
    const wrapped = min + repeat(value - min, max - min);
    return wrapped >= max ? min : wrapped;
}

/**
 * Remaps a number from one range to another.
 */
export function remap(number: number, inLow: number, inHigh: number, outLow: number, outHigh: number): number {
    const scale = (number - inLow) / (inHigh - inLow);
    return outLow + scale * (outHigh - outLow);
}

/**
 * Remaps a number from one range to another, clamping the result to the output range.
 * The output range may be inverted (`outLow > outHigh`).
 */
export function remapClamp(value: number, inLow: number, inHigh: number, outLow: number, outHigh: number): number {
    const remapped = outLow + ((value - inLow) / (inHigh - inLow)) * (outHigh - outLow);
    return Math.max(Math.min(outLow, outHigh), Math.min(Math.max(outLow, outHigh), remapped));
}

/**
 * Smooth Hermite step from 0 to 1 as `x` goes from `edge0` to `edge1`, matching GLSL `smoothstep`.
 * Clamped outside the edges, with zero slope at both of them. Equal edges act as a step at `edge0`,
 * matching what GPU `clamp` typically produces.
 *
 * https://en.wikipedia.org/wiki/Smoothstep
 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
    if (edge0 === edge1) return x <= edge0 ? 0 : 1;
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
}

/**
 * Ken Perlin's smootherstep, like smoothstep but with zero slope and curvature at both edges.
 * Same curve as `fade`, clamped outside the edges. Equal edges act as a step at `edge0`.
 *
 * https://en.wikipedia.org/wiki/Smoothstep#Variations
 */
export function smootherstep(edge0: number, edge1: number, x: number): number {
    if (edge0 === edge1) return x <= edge0 ? 0 : 1;
    return fade(clamp((x - edge0) / (edge1 - edge0), 0, 1));
}
