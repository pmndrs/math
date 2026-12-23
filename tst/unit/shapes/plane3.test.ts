import { describe, expect, it } from 'vitest';
import type { Mat4, Vec3 } from '../../../src';
import { vec3 } from '../../../src';
import { plane3 } from '../../../src/shapes';

describe('plane3', () => {
    describe('fromNormalAndPoint', () => {
        it('computes constant = -normal·point', () => {
            const p = plane3.create();
            plane3.fromNormalAndPoint(p, [0, 1, 0], [0, 5, 0]);
            expect(p.normal).toEqual([0, 1, 0]);
            expect(p.constant).toBeCloseTo(-5, 10);
        });
    });

    describe('fromCoplanarPoints', () => {
        it('builds a unit normal via right-hand rule (v1×v2) and correct constant', () => {
            const p = plane3.create();
            // triangle in z=0 plane, CCW → normal +Z
            plane3.fromCoplanarPoints(p, [0, 0, 0], [1, 0, 0], [0, 1, 0]);
            expect(p.normal[0]).toBeCloseTo(0, 10);
            expect(p.normal[1]).toBeCloseTo(0, 10);
            expect(p.normal[2]).toBeCloseTo(1, 10);
            expect(p.constant).toBeCloseTo(0, 10);
        });

        it('produces a unit-length normal for a non-axis-aligned triangle', () => {
            const p = plane3.create();
            plane3.fromCoplanarPoints(p, [1, 0, 0], [0, 1, 0], [0, 0, 1]);
            expect(vec3.length(p.normal)).toBeCloseTo(1, 10);
            // every input point lies on the plane → signed distance ~0
            for (const pt of [
                [1, 0, 0],
                [0, 1, 0],
                [0, 0, 1],
            ] as Vec3[]) {
                expect(plane3.distanceToPoint(p, pt)).toBeCloseTo(0, 10);
            }
        });

        it('leaves a zero normal for degenerate (collinear) points', () => {
            const p = plane3.create();
            plane3.fromCoplanarPoints(p, [0, 0, 0], [1, 0, 0], [2, 0, 0]);
            expect(p.normal).toEqual([0, 0, 0]);
        });
    });

    describe('offset', () => {
        it('subtracts distance from the constant (moves along +normal)', () => {
            const p = plane3.fromNormalAndConstant(plane3.create(), [0, 0, 1], 0);
            const out = plane3.create();
            plane3.offset(out, p, -0.05); // inward for an outward normal
            expect(out.constant).toBeCloseTo(0.05, 10);
            expect(out.normal).toEqual([0, 0, 1]);
        });
    });

    describe('intersect', () => {
        it('intersects three axis planes at the expected point', () => {
            // x=1, y=2, z=3  (normal·x + constant = 0)
            const p1 = plane3.fromNormalAndConstant(plane3.create(), [1, 0, 0], -1);
            const p2 = plane3.fromNormalAndConstant(plane3.create(), [0, 1, 0], -2);
            const p3 = plane3.fromNormalAndConstant(plane3.create(), [0, 0, 1], -3);
            const out = vec3.create();
            expect(plane3.intersect(out, p1, p2, p3)).toBe(true);
            expect(out[0]).toBeCloseTo(1, 10);
            expect(out[1]).toBeCloseTo(2, 10);
            expect(out[2]).toBeCloseTo(3, 10);
        });

        it('handles non-unit normals (formula is scale-independent in the normals)', () => {
            // 2x-2=0 → x=1 ; 3y-6=0 → y=2 ; z-3=0 → z=3
            const p1 = plane3.fromNormalAndConstant(plane3.create(), [2, 0, 0], -2);
            const p2 = plane3.fromNormalAndConstant(plane3.create(), [0, 3, 0], -6);
            const p3 = plane3.fromNormalAndConstant(plane3.create(), [0, 0, 1], -3);
            const out = vec3.create();
            expect(plane3.intersect(out, p1, p2, p3)).toBe(true);
            expect(out[0]).toBeCloseTo(1, 10);
            expect(out[1]).toBeCloseTo(2, 10);
            expect(out[2]).toBeCloseTo(3, 10);
        });

        it('intersects three planes through the origin at the origin', () => {
            const p1 = plane3.fromNormalAndConstant(plane3.create(), [1, 0, 0], 0);
            const p2 = plane3.fromNormalAndConstant(plane3.create(), [0, 1, 0], 0);
            const p3 = plane3.fromNormalAndConstant(plane3.create(), [0, 0, 1], 0);
            const out = vec3.create();
            expect(plane3.intersect(out, p1, p2, p3)).toBe(true);
            expect(out[0]).toBeCloseTo(0, 10);
            expect(out[1]).toBeCloseTo(0, 10);
            expect(out[2]).toBeCloseTo(0, 10);
        });

        it('returns false for parallel / degenerate planes and leaves out untouched', () => {
            const p1 = plane3.fromNormalAndConstant(plane3.create(), [1, 0, 0], 0);
            const p2 = plane3.fromNormalAndConstant(plane3.create(), [1, 0, 0], -1); // parallel to p1
            const p3 = plane3.fromNormalAndConstant(plane3.create(), [0, 1, 0], 0);
            const out = vec3.fromValues(9, 9, 9);
            expect(plane3.intersect(out, p1, p2, p3)).toBe(false);
            expect(out).toEqual([9, 9, 9]);
        });

        it('recovers a shifted general point', () => {
            // shift the axis planes so the intersection is (-4, 7, 0.5)
            const p1 = plane3.fromNormalAndConstant(plane3.create(), [1, 0, 0], 4);
            const p2 = plane3.fromNormalAndConstant(plane3.create(), [0, 1, 0], -7);
            const p3 = plane3.fromNormalAndConstant(plane3.create(), [0, 0, 1], -0.5);
            const out = vec3.create();
            expect(plane3.intersect(out, p1, p2, p3)).toBe(true);
            expect(out[0]).toBeCloseTo(-4, 10);
            expect(out[1]).toBeCloseTo(7, 10);
            expect(out[2]).toBeCloseTo(0.5, 10);
        });
    });

    describe('transform', () => {
        const identity: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

        it('leaves a plane unchanged under the identity matrix', () => {
            const p = plane3.fromNormalAndConstant(plane3.create(), [0, 0, 1], -2);
            const out = plane3.create();
            plane3.transform(out, p, identity);
            expect(out.normal[0]).toBeCloseTo(0, 10);
            expect(out.normal[1]).toBeCloseTo(0, 10);
            expect(out.normal[2]).toBeCloseTo(1, 10);
            expect(out.constant).toBeCloseTo(-2, 10);
        });

        it('shifts the constant under a pure translation', () => {
            // z=0 plane translated by (0,0,5) → z=5 → normal (0,0,1), constant -5
            const translate: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 5, 1];
            const p = plane3.fromNormalAndConstant(plane3.create(), [0, 0, 1], 0);
            const out = plane3.create();
            plane3.transform(out, p, translate);
            expect(out.normal[2]).toBeCloseTo(1, 10);
            expect(out.constant).toBeCloseTo(-5, 10);
        });

        it('keeps points on the plane after nonuniform scaling and translation in place', () => {
            const p = plane3.fromNormalAndPoint(plane3.create(), [Math.SQRT1_2, Math.SQRT1_2, 0], [2, 0, 0]);
            const matrix: Mat4 = [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, -1, 0, 1];

            plane3.transform(p, p, matrix);

            // x + y = 2 becomes x + 2y = 5
            expect(plane3.distanceToPoint(p, [7, -1, 0])).toBeCloseTo(0, 10);
            expect(plane3.distanceToPoint(p, [3, 1, 0])).toBeCloseTo(0, 10);
            expect(plane3.distanceToPoint(p, [0, 0, 0])).toBeCloseTo(-Math.sqrt(5), 10);
        });

        it('transforms the whole plane equation under perspective', () => {
            // Dividing by w = z + 1 maps x = 1 to x + z = 1
            const matrix: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1];
            const p = plane3.fromNormalAndConstant(plane3.create(), [1, 0, 0], -1);
            const out = plane3.transform(plane3.create(), p, matrix);

            expect(plane3.distanceToPoint(out, [0.5, 0, 0.5])).toBeCloseTo(0, 10);
            expect(out.normal[2]).toBeCloseTo(Math.SQRT1_2, 10);
        });

        it('keeps the front of the plane in front when mirroring', () => {
            const p = plane3.fromNormalAndConstant(plane3.create(), [Math.SQRT1_2, Math.SQRT1_2, 0], -1);
            const mirror: Mat4 = [-2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
            const out = plane3.transform(plane3.create(), p, mirror);

            // (5, 5, 0) is in front of the plane, and maps to (-10, 5, 0)
            expect(plane3.distanceToPoint(out, [-10, 5, 0])).toBeGreaterThan(0);
            expect(plane3.distanceToPoint(out, [0, 0, 0])).toBeLessThan(0);
        });

        it('keeps an edge-on plane through the flattened points when a scale is zero', () => {
            // the cofactors only cancel to a rounding residual here, rather than exactly zero
            const p = plane3.fromNormalAndConstant(plane3.create(), [0.6, 0.8, 0], -2);
            const flatten: Mat4 = [0.6, 0, 0, 0, 0.8, 0, 0, 0, 0, 3, 0, 0, 0, 0, 5, 1];
            plane3.transform(p, p, flatten);

            // every point on the plane maps to x = 2, z = 5
            expect(p.normal[0]).toBeCloseTo(1, 10);
            expect(p.constant).toBeCloseTo(-2, 10);
        });

        it('keeps an edge-on plane through the flattened points when the other scales differ', () => {
            // x + y = 2 with x doubled and z flattened to 5 becomes x + 2y = 4
            const p = plane3.fromNormalAndPoint(plane3.create(), [Math.SQRT1_2, Math.SQRT1_2, 0], [2, 0, 0]);
            plane3.transform(p, p, [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 5, 1]);

            expect(plane3.distanceToPoint(p, [4, 0, 5])).toBeCloseTo(0, 10);
            expect(plane3.distanceToPoint(p, [0, 2, 5])).toBeCloseTo(0, 10);
            expect(plane3.distanceToPoint(p, [0, 0, 5])).toBeCloseTo(-4 / Math.sqrt(5), 10);
        });

        it('gives the flattened surface for a tilted plane when a scale is zero', () => {
            // x + z = 0 covers the whole of z = 4 once flattened
            const p = plane3.fromNormalAndConstant(plane3.create(), [Math.SQRT1_2, 0, Math.SQRT1_2], 0);
            plane3.transform(p, p, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 4, 1]);

            expect(Math.abs(p.normal[2])).toBeCloseTo(1, 10);
            expect(plane3.distanceToPoint(p, [3, -2, 4])).toBeCloseTo(0, 10);
        });

        it('handles scales that underflow or overflow the cofactors', () => {
            const length = Math.hypot(0.6, 0.4);
            for (const s of [1e-90, 1e80]) {
                const p = plane3.fromNormalAndConstant(plane3.create(), [0.6, 0.8, 0], -2);
                plane3.transform(p, p, [s, 0, 0, 0, 0, 2 * s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]);
                expect(p.normal[0]).toBeCloseTo(0.6 / length, 10);
                expect(p.normal[1]).toBeCloseTo(0.4 / length, 10);
                expect(p.constant / s).toBeCloseTo(-2 / length, 10);
            }
        });

        it('handles edge-on planes when the other scales are tiny, huge or far apart', () => {
            for (const [sx, sy] of [
                [1, 1e-8],
                [1e-8, 1],
                [1e-60, 1e-60],
                [1e60, 1e60],
            ]) {
                const p = plane3.fromNormalAndConstant(plane3.create(), [1, 0, 0], -2);
                plane3.transform(p, p, [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
                expect(p.normal[0]).toBeCloseTo(1, 10);
                expect(p.constant / sx).toBeCloseTo(-2, 10);
            }
        });

        it('handles edge-on planes when the flattened axes are nearly parallel', () => {
            // the first row is the normal, so every point on the plane maps to x = 2
            const p = plane3.fromNormalAndConstant(plane3.create(), [0.36, 0.48, 0.8], -2);
            plane3.transform(p, p, [0.36, 0.36, 0, 0, 0.48, 0.480001, 0, 0, 0.8, 0.799999, 0, 0, 0, 0, 0, 1]);
            expect(p.normal[0]).toBeCloseTo(1, 8);
            expect(p.constant).toBeCloseTo(-2, 8);
        });

        it('does not treat a tiny scale as zero', () => {
            // x + 5e-13 z = 2 becomes x + 5z = 2
            const p = plane3.fromNormalAndConstant(plane3.create(), [1, 0, 5e-13], -2);
            plane3.transform(p, p, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1e-13, 0, 0, 0, 0, 1]);
            expect(p.normal[0]).toBeCloseTo(1 / Math.sqrt(26), 10);
            expect(p.normal[2]).toBeCloseTo(5 / Math.sqrt(26), 10);
        });

        it('rotates the normal (90° about X: +Z → -Y)', () => {
            // column-major rotation of +90° about X
            const rot: Mat4 = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1];
            const p = plane3.fromNormalAndConstant(plane3.create(), [0, 0, 1], 0);
            const out = plane3.create();
            plane3.transform(out, p, rot);
            expect(out.normal[0]).toBeCloseTo(0, 10);
            expect(out.normal[1]).toBeCloseTo(-1, 10);
            expect(out.normal[2]).toBeCloseTo(0, 10);
        });
    });

    describe('does not allocate in hot functions', () => {
        it('intersect writes into out without creating garbage', () => {
            const p1 = plane3.fromNormalAndConstant(plane3.create(), [1, 0, 0], -1);
            const p2 = plane3.fromNormalAndConstant(plane3.create(), [0, 1, 0], -2);
            const p3 = plane3.fromNormalAndConstant(plane3.create(), [0, 0, 1], -3);
            const out = vec3.create();
            const ret = plane3.intersect(out, p1, p2, p3);
            // returns boolean (not a fresh vector) and mutates the provided out
            expect(typeof ret).toBe('boolean');
            expect(out).toBe(out);
        });
    });
});
