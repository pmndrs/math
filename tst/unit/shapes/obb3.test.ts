import { describe, expect, it } from 'vitest';
import * as euler from '../../../src/core/euler';
import { EulerOrder } from '../../../src/core/euler';
import * as mat3 from '../../../src/core/mat3';
import * as mat4 from '../../../src/core/mat4';
import * as quat from '../../../src/core/quat';
import * as vec3 from '../../../src/core/vec3';
import * as box3 from '../../../src/shapes/box3';
import * as obb3 from '../../../src/shapes/obb3';

describe('obb3', () => {
    describe('setFromBox3', () => {
        it('converts AABB to OBB with identity rotation', () => {
            const aabb = box3.create();
            box3.set(aabb, -1, -2, -3, 1, 2, 3);
            const obb = obb3.create();
            obb3.setFromBox3(obb, aabb);

            // Center should be at origin
            expect(obb.center[0]).toBeCloseTo(0);
            expect(obb.center[1]).toBeCloseTo(0);
            expect(obb.center[2]).toBeCloseTo(0);

            // Half extents should be half of the box dimensions
            expect(obb.halfExtents[0]).toBeCloseTo(1);
            expect(obb.halfExtents[1]).toBeCloseTo(2);
            expect(obb.halfExtents[2]).toBeCloseTo(3);

            // Should have identity rotation
            const identity = mat3.create();
            for (let i = 0; i < 9; i++) {
                expect(obb.rotation[i]).toBeCloseTo(identity[i]);
            }
        });
    });

    describe('containsPoint', () => {
        it('returns true for point inside axis-aligned OBB', () => {
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            expect(obb3.containsPoint(obb, [0, 0, 0])).toBe(true);
            expect(obb3.containsPoint(obb, [0.5, 0.5, 0.5])).toBe(true);
            expect(obb3.containsPoint(obb, [-0.5, -0.5, -0.5])).toBe(true);
        });

        it('returns false for point outside axis-aligned OBB', () => {
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            expect(obb3.containsPoint(obb, [2, 0, 0])).toBe(false);
            expect(obb3.containsPoint(obb, [0, 2, 0])).toBe(false);
            expect(obb3.containsPoint(obb, [0, 0, 2])).toBe(false);
        });

        it('returns true for point inside rotated OBB', () => {
            const obb = obb3.create();
            const rotation = quat.create();
            const eulerAngles = euler.fromValues(0, Math.PI / 4, 0, EulerOrder.XYZ); // Rotate 45° around Y axis
            quat.fromEuler(rotation, eulerAngles);
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [1, 1, 1], rotation);

            expect(obb3.containsPoint(obb, [0, 0, 0])).toBe(true);
        });
    });

    describe('clampPoint', () => {
        it('clamps point to OBB surface', () => {
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            const result = vec3.create();
            obb3.clampPoint(result, obb, [2, 0, 0]);

            expect(result[0]).toBeCloseTo(1);
            expect(result[1]).toBeCloseTo(0);
            expect(result[2]).toBeCloseTo(0);
        });

        it('returns point if inside OBB', () => {
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            const result = vec3.create();
            obb3.clampPoint(result, obb, [0.5, 0.5, 0.5]);

            expect(result[0]).toBeCloseTo(0.5);
            expect(result[1]).toBeCloseTo(0.5);
            expect(result[2]).toBeCloseTo(0.5);
        });

        it('clamps along a rotated axis (90° about Z, long side along world +Y)', () => {
            const obb = obb3.create();
            const rot = quat.create();
            quat.fromEuler(rot, euler.fromValues(0, 0, Math.PI / 2, EulerOrder.XYZ));
            // half extents (2,1,1): after +90° about Z the "2" axis points along world +Y
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [2, 1, 1], rot);

            const result = vec3.create();
            obb3.clampPoint(result, obb, [0, 5, 0]);

            // projection onto the long (first) axis is 5, clamped to 2, back in world space → (0,2,0)
            expect(result[0]).toBeCloseTo(0);
            expect(result[1]).toBeCloseTo(2);
            expect(result[2]).toBeCloseTo(0);
        });

        it('does not corrupt the result when out === point (reads offset first)', () => {
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            const p = vec3.fromValues(2, 0, 0);
            obb3.clampPoint(p, obb, p); // aliased out/point
            expect(p[0]).toBeCloseTo(1);
            expect(p[1]).toBeCloseTo(0);
            expect(p[2]).toBeCloseTo(0);
        });
    });

    describe('intersectsOBB', () => {
        it('returns true for overlapping axis-aligned OBBs', () => {
            const obb1 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb1, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            const obb2 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb2, [0.5, 0.5, 0.5], [1, 1, 1], [0, 0, 0, 1]);

            expect(obb3.intersectsOBB3(obb1, obb2)).toBe(true);
        });

        it('returns false for non-overlapping axis-aligned OBBs', () => {
            const obb1 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb1, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            const obb2 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb2, [3, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            expect(obb3.intersectsOBB3(obb1, obb2)).toBe(false);
        });

        it('returns true for touching OBBs', () => {
            const obb1 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb1, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            const obb2 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb2, [2, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            expect(obb3.intersectsOBB3(obb1, obb2)).toBe(true);
        });

        it('returns true for overlapping rotated OBBs', () => {
            const obb1 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb1, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            const rotation = quat.create();
            const eulerAngles = euler.fromValues(0, Math.PI / 4, 0, EulerOrder.XYZ);
            quat.fromEuler(rotation, eulerAngles);
            const obb2 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb2, [0, 0, 0], [1, 1, 1], rotation);

            expect(obb3.intersectsOBB3(obb1, obb2)).toBe(true);
        });

        it('returns false for two rotated OBBs separated by a large gap', () => {
            // both tilted 45° about Z so the R/AbsR/tInA path runs fully on a false result
            const rot = quat.create();
            quat.fromEuler(rot, euler.fromValues(0, 0, Math.PI / 4, EulerOrder.XYZ));
            const obb1 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb1, [0, 0, 0], [1, 1, 1], rot);
            const obb2 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb2, [10, 0, 0], [1, 1, 1], rot);

            expect(obb3.intersectsOBB3(obb1, obb2)).toBe(false);
        });

        it('returns true for overlapping parallel long-thin OBBs (all cross axes degenerate)', () => {
            // Identical orientation => every edge pair is parallel, so all 9 edge-cross
            // axes are ~zero and get skipped; the result must come from the face axes.
            const obb1 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb1, [0, 0, 0], [5, 0.5, 0.5], [0, 0, 0, 1]);
            const obb2 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb2, [1, 0, 0], [5, 0.5, 0.5], [0, 0, 0, 1]);

            expect(obb3.intersectsOBB3(obb1, obb2)).toBe(true);
        });

        it('returns false for separated parallel OBBs (cross axes skipped, face axis separates)', () => {
            // Parallel again (cross axes degenerate), but separated along Y: the skip must
            // not hide the real separation, which the B1/A1 face axis still catches.
            const obb1 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb1, [0, 0, 0], [5, 0.5, 0.5], [0, 0, 0, 1]);
            const obb2 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb2, [0, 2, 0], [5, 0.5, 0.5], [0, 0, 0, 1]);

            expect(obb3.intersectsOBB3(obb1, obb2)).toBe(false);
        });

        it('returns true for overlapping near-parallel long-thin OBBs', () => {
            // A hair off parallel (1e-4 rad about Z): 1 - R^2 ~ 1e-8 < epsilon, so the
            // near-degenerate cross axes are skipped rather than tested unstably.
            const obb1 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb1, [0, 0, 0], [5, 0.5, 0.5], [0, 0, 0, 1]);

            const rotation = quat.create();
            quat.fromEuler(rotation, euler.fromValues(0, 0, 1e-4, EulerOrder.XYZ));
            const obb2 = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb2, [1, 0, 0], [5, 0.5, 0.5], rotation);

            expect(obb3.intersectsOBB3(obb1, obb2)).toBe(true);
        });
    });

    describe('intersectsBox3', () => {
        it('returns true for overlapping OBB and AABB', () => {
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            const aabb = box3.create();
            box3.set(aabb, -0.5, -0.5, -0.5, 0.5, 0.5, 0.5);

            expect(obb3.intersectsBox3(obb, aabb)).toBe(true);
        });

        it('returns false for non-overlapping OBB and AABB', () => {
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [1, 1, 1], [0, 0, 0, 1]);

            const aabb = box3.create();
            box3.set(aabb, 3, 3, 3, 4, 4, 4);

            expect(obb3.intersectsBox3(obb, aabb)).toBe(false);
        });
    });

    describe('applyMatrix4', () => {
        it('transforms center correctly with rotation', () => {
            // OBB at [1, 0, 0] with identity rotation
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [1, 0, 0], [0.5, 0.5, 0.5], [0, 0, 0, 1]);

            // 90° rotation around Z axis: (1,0,0) -> (0,1,0)
            const matrix = mat4.create();
            const rotation = quat.create();
            quat.fromEuler(rotation, euler.fromValues(0, 0, Math.PI / 2, EulerOrder.XYZ));
            mat4.fromRotationTranslation(matrix, rotation, [0, 0, 0]);

            const result = obb3.create();
            obb3.applyMatrix4(result, obb, matrix);

            // Center should rotate from [1,0,0] to [0,1,0]
            expect(result.center[0]).toBeCloseTo(0);
            expect(result.center[1]).toBeCloseTo(1);
            expect(result.center[2]).toBeCloseTo(0);
        });

        it('transforms center correctly with translation', () => {
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [1, 2, 3], [0.5, 0.5, 0.5], [0, 0, 0, 1]);

            // Pure translation
            const matrix = mat4.create();
            mat4.fromTranslation(matrix, [10, 20, 30]);

            const result = obb3.create();
            obb3.applyMatrix4(result, obb, matrix);

            expect(result.center[0]).toBeCloseTo(11);
            expect(result.center[1]).toBeCloseTo(22);
            expect(result.center[2]).toBeCloseTo(33);
        });

        it('applies rotation in correct order', () => {
            // OBB rotated 90° around Y (X-axis points toward +Z)
            const obb = obb3.create();
            const obbRotation = quat.create();
            quat.fromEuler(obbRotation, euler.fromValues(0, Math.PI / 2, 0, EulerOrder.XYZ));
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [1, 1, 1], obbRotation);

            // Matrix: 90° rotation around Z (Y-axis points toward -X)
            const matrix = mat4.create();
            const matRotation = quat.create();
            quat.fromEuler(matRotation, euler.fromValues(0, 0, Math.PI / 2, EulerOrder.XYZ));
            mat4.fromRotationTranslation(matrix, matRotation, [0, 0, 0]);

            const result = obb3.create();
            obb3.applyMatrix4(result, obb, matrix);

            // Combined rotation: first Y then Z
            // Original X-axis [1,0,0] -> after Y rot -> [0,0,-1] -> after Z rot -> [0,0,-1]
            // Original Y-axis [0,1,0] -> after Y rot -> [0,1,0] -> after Z rot -> [-1,0,0]
            // Original Z-axis [0,0,1] -> after Y rot -> [1,0,0] -> after Z rot -> [0,1,0]
            const r = result.rotation;
            expect(r[0]).toBeCloseTo(0); // X-axis x
            expect(r[1]).toBeCloseTo(0); // X-axis y
            expect(r[2]).toBeCloseTo(-1); // X-axis z
            expect(r[3]).toBeCloseTo(-1); // Y-axis x
            expect(r[4]).toBeCloseTo(0); // Y-axis y
            expect(r[5]).toBeCloseTo(0); // Y-axis z
        });

        it('scales half extents correctly', () => {
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [1, 2, 3], [0, 0, 0, 1]);

            const matrix = mat4.create();
            mat4.fromScaling(matrix, [2, 3, 4]);

            const result = obb3.create();
            obb3.applyMatrix4(result, obb, matrix);

            expect(result.halfExtents[0]).toBeCloseTo(2);
            expect(result.halfExtents[1]).toBeCloseTo(6);
            expect(result.halfExtents[2]).toBeCloseTo(12);
        });

        it('handles combined rotation, non-uniform scale, and translation', () => {
            const obbRotation = quat.create();
            quat.fromEuler(obbRotation, euler.fromValues(0.3, -0.7, 1.1, EulerOrder.XYZ));
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [2, -1, 4], [1, 2, 3], obbRotation);

            const matRotation = quat.create();
            quat.fromEuler(matRotation, euler.fromValues(-0.5, 0.9, 0.2, EulerOrder.XYZ));
            const matrix = mat4.create();
            mat4.fromRotationTranslationScale(matrix, matRotation, [5, -2, 1], [2, 0.5, 3]);

            const result = obb3.create();
            obb3.applyMatrix4(result, obb, matrix);
            expectEnclosesTransformed(result, obb, matrix);
        });

        it('handles reflection (negative determinant)', () => {
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [1, 2, 3], [1, 1, 1], [0, 0, 0, 1]);

            // Negative scale on X makes the determinant negative.
            const matrix = mat4.create();
            mat4.fromScaling(matrix, [-2, 3, 4]);

            const result = obb3.create();
            obb3.applyMatrix4(result, obb, matrix);

            // Half extents stay positive.
            expect(result.halfExtents[0]).toBeCloseTo(2);
            expect(result.halfExtents[1]).toBeCloseTo(3);
            expect(result.halfExtents[2]).toBeCloseTo(4);
            expectEnclosesTransformed(result, obb, matrix);
        });

        it('mirrors a rotated box', () => {
            const obbRotation = quat.setAxisAngle(quat.create(), [0, 0, 1], Math.PI / 6);
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [3, 1, 1], obbRotation);

            const matrix = mat4.fromScaling(mat4.create(), [-1, 1, 1]);
            const result = obb3.applyMatrix4(obb3.create(), obb, matrix);

            // a point near the end of the long axis stays inside once both are mirrored
            const x = 2.9 * Math.cos(Math.PI / 6);
            const y = 2.9 * Math.sin(Math.PI / 6);
            expect(obb3.containsPoint(obb, [x, y, 0])).toBe(true);
            expect(obb3.containsPoint(result, [-x, y, 0])).toBe(true);
            expect(obb3.containsPoint(result, [x, y, 0])).toBe(false);
            expect(mat3.determinant(result.rotation)).toBeCloseTo(1);
        });

        it('scales a box turned by 90 degrees along the world axes', () => {
            const obb = obb3.create();
            const obbRotation = quat.setAxisAngle(quat.create(), [0, 0, 1], Math.PI / 2);
            obb3.setFromCenterHalfExtentsQuaternion(obb, [0, 0, 0], [3, 1, 1], obbRotation);

            const matrix = mat4.fromScaling(mat4.create(), [2, 1, 1]);
            const result = obb3.applyMatrix4(obb3.create(), obb, matrix);

            // the box's y axis is the one along world x
            expect(result.halfExtents[0]).toBeCloseTo(3);
            expect(result.halfExtents[1]).toBeCloseTo(2);
            expect(result.halfExtents[2]).toBeCloseTo(1);
            expectEnclosesTransformed(result, obb, matrix);
        });

        it('encloses the shape when non-uniform scale skews and mirrors a rotated box', () => {
            const obb = obb3.create();
            const obbRotation = quat.fromEuler(quat.create(), euler.fromValues(0.3, -0.7, 1.1, EulerOrder.XYZ));

            // each choice of longest edge
            for (const halfExtents of [
                [4, 1, 2],
                [2, 4, 1],
                [1, 2, 4],
            ] as const) {
                obb3.setFromCenterHalfExtentsQuaternion(obb, [2, -1, 4], halfExtents, obbRotation);
                for (const scale of [
                    [2, 0.5, 3],
                    [-2, 0.5, 3],
                ] as const) {
                    const matrix = mat4.fromScaling(mat4.create(), scale);
                    expectEnclosesTransformed(obb3.applyMatrix4(obb3.create(), obb, matrix), obb, matrix);
                }
            }
        });

        it('encloses the shape when only one pair of axes is skewed', () => {
            const obb = obb3.create();
            for (const [axis, scale] of [
                [
                    [1, 0, 0],
                    [1, 2, 1],
                ],
                [
                    [0, 1, 0],
                    [2, 1, 1],
                ],
                [
                    [0, 0, 1],
                    [2, 1, 1],
                ],
            ] as const) {
                obb3.setFromCenterHalfExtentsQuaternion(
                    obb,
                    [0, 0, 0],
                    [1, 1, 1],
                    quat.setAxisAngle(quat.create(), axis, Math.PI / 4),
                );
                const matrix = mat4.fromScaling(mat4.create(), scale);
                expectEnclosesTransformed(obb3.applyMatrix4(obb3.create(), obb, matrix), obb, matrix);
            }
        });

        it('encloses the shape under a slight shear', () => {
            const obb = obb3.create();
            const matrix = mat4.create();
            matrix[4] = 1e-3;
            expectEnclosesTransformed(obb3.applyMatrix4(obb3.create(), obb, matrix), obb, matrix);
        });

        it('keeps a valid rotation when scale collapses the box', () => {
            const obb = obb3.create();
            const obbRotation = quat.fromEuler(quat.create(), euler.fromValues(0.3, -0.7, 1.1, EulerOrder.XYZ));
            obb3.setFromCenterHalfExtentsQuaternion(obb, [2, -1, 4], [1, 2, 3], obbRotation);

            for (const scale of [
                [0, 1, 1],
                [0, 0, 2],
                [0, 0, 0],
            ] as const) {
                const matrix = mat4.fromScaling(mat4.create(), scale);
                expectEnclosesTransformed(obb3.applyMatrix4(obb3.create(), obb, matrix), obb, matrix);
            }
        });

        it('supports transforming in place (out === obb)', () => {
            const obbRotation = quat.create();
            quat.fromEuler(obbRotation, euler.fromValues(0.2, 0.4, -0.6, EulerOrder.XYZ));
            const obb = obb3.create();
            obb3.setFromCenterHalfExtentsQuaternion(obb, [1, 1, 1], [1, 2, 3], obbRotation);
            const reference = obb3.clone(obb);

            const matRotation = quat.create();
            quat.fromEuler(matRotation, euler.fromValues(0.5, -0.3, 0.8, EulerOrder.XYZ));
            const matrix = mat4.create();
            mat4.fromRotationTranslationScale(matrix, matRotation, [3, -1, 2], [1.5, 2, 0.5]);

            obb3.applyMatrix4(obb, obb, matrix);
            expectEnclosesTransformed(obb, reference, matrix);
        });
    });
});

/**
 * Expects `result` to be a right-handed box whose faces all touch the box `obb`
 * transformed by `matrix`, so it encloses the true shape with no slack.
 */
function expectEnclosesTransformed(result: obb3.OBB3, obb: obb3.OBB3, matrix: mat4.Mat4): void {
    const r = result.rotation;
    const axes = [0, 3, 6].map((i): vec3.Vec3 => [r[i], r[i + 1], r[i + 2]]);
    expect(mat3.determinant(r)).toBeCloseTo(1, 6);
    expect(vec3.dot(axes[0], axes[1])).toBeCloseTo(0, 6);
    expect(vec3.dot(axes[0], axes[2])).toBeCloseTo(0, 6);
    expect(vec3.dot(axes[1], axes[2])).toBeCloseTo(0, 6);

    const reach = [0, 0, 0];
    for (let corner = 0; corner < 8; corner++) {
        const p = vec3.clone(obb.center);
        for (let k = 0; k < 3; k++) {
            const offset = corner & (1 << k) ? obb.halfExtents[k] : -obb.halfExtents[k];
            for (let d = 0; d < 3; d++) p[d] += offset * obb.rotation[k * 3 + d];
        }
        vec3.transformMat4(p, p, matrix);
        vec3.subtract(p, p, result.center);
        for (let k = 0; k < 3; k++) reach[k] = Math.max(reach[k], vec3.dot(p, axes[k]));
    }
    for (let k = 0; k < 3; k++) expect(result.halfExtents[k]).toBeCloseTo(reach[k], 6);
}
