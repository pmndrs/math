import { describe, expect, it } from 'vitest';
import { mat4, type Mat4, type Quat, quat, type Vec3, vec3, view } from '../../../src/view';

describe('view', () => {
    it('runs a function in place on a packed array', () => {
        // Three positions side by side
        const positions = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        const position = view<Vec3>(positions, 3);

        vec3.scale(position, position, 2);

        expect(positions).toEqual([1, 2, 3, 8, 10, 12, 7, 8, 9]);
    });

    it('walks a column by moving one view', () => {
        const positions = new Float32Array([0, 0, 0, 10, 10, 10]);
        const velocities = new Float32Array([1, 2, 3, 4, 5, 6]);
        const position = view<Vec3>(positions);
        const velocity = view<Vec3>(velocities);

        for (let row = 0; row < 2; row++) {
            position.offset = velocity.offset = row * 3;
            vec3.scaleAndAdd(position, position, velocity, 0.5);
        }

        expect(Array.from(positions)).toEqual([0.5, 1, 1.5, 12, 12.5, 13]);
    });

    it('mixes columns of different tuple types', () => {
        const rotations = [0, 0, 0, 1];
        const positions = [1, 2, 3];
        const matrices = new Array(32).fill(0);
        const matrix = view<Mat4>(matrices, 16);

        mat4.fromRotationTranslation(matrix, view<Quat>(rotations), view<Vec3>(positions));

        expect(matrices.slice(0, 16)).toEqual(new Array(16).fill(0));
        expect(matrices.slice(16)).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 2, 3, 1]);
    });

    it('creates a view over an array of its own for scratch and constants', () => {
        const up = vec3.fromValues(0, 1, 0);
        const scratch = quat.create();

        expect(up).toEqual({ array: [0, 1, 0], offset: 0 });
        expect(scratch).toEqual({ array: [0, 0, 0, 1], offset: 0 });
    });

    it('treats two views of the same elements as the same tuple', () => {
        const matrices = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

        mat4.transpose(view<Mat4>(matrices, 2), view<Mat4>(matrices, 2));

        expect(matrices).toEqual([0, 0, 1, 5, 9, 13, 2, 6, 10, 14, 3, 7, 11, 15, 4, 8, 12, 16]);
    });

    it('copies to and from tuples with fromBuffer and toBuffer', () => {
        const positions = [0, 0, 0, 4, 5, 6];
        const position = view<Vec3>(positions, 3);
        const tuple = [0, 0, 0];

        vec3.toBuffer(tuple, position, 0);
        expect(tuple).toEqual([4, 5, 6]);

        vec3.fromBuffer(position, [7, 8, 9], 0);
        expect(positions).toEqual([0, 0, 0, 7, 8, 9]);
    });
});
