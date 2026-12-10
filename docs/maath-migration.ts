/* SNIPPET_START: values */
import { remap, type Vec3, vec3 } from 'math';

const opacity = remap(25, 0, 100, 0, 1); // 0.25
const position: Vec3 = [1, 2, 3];
const offset: Vec3 = [0, 1, 0];
const out = vec3.create();
vec3.add(out, position, offset); // out is [1, 3, 3]
/* SNIPPET_END: values */

/* SNIPPET_START: settle */
import { spring } from 'math/time';

const opacitySpring = spring.create(0);

function advanceOpacity(target: number, delta: number) {
    spring.damp(opacitySpring, target, 0.25, delta);
    const settled = Math.abs(opacitySpring.value - target) < 0.001 && Math.abs(opacitySpring.velocity) < 0.001;
    if (settled) {
        opacitySpring.value = target;
        opacitySpring.velocity = 0;
    }
    return { opacity: opacitySpring.value, needsAnotherFrame: !settled };
}
/* SNIPPET_END: settle */
