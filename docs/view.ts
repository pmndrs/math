/* SNIPPET_START: view */
import { type Vec3, vec3, view } from 'math/view';

// 1000 positions and 1000 velocities, each packed side by side in one array
const positions = new Float32Array(1000 * 3);
const velocities = new Float32Array(1000 * 3);

// a view is a plain { array, offset }: a tuple that lives inside a packed array
const position = view<Vec3>(positions);
const velocity = view<Vec3>(velocities);

for (let i = 0; i < 1000; i++) {
    // move the views to the next tuple by writing their offset
    position.offset = velocity.offset = i * 3;

    // same functions and argument order as `math`, reading and writing the arrays in place
    vec3.scaleAndAdd(position, position, velocity, 1 / 60);
}
/* SNIPPET_END: view */
