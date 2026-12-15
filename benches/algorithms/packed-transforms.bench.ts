import { bench, group } from "@pmndrs/labs";
import * as mat4 from "../../src/core/mat4";
import type { Mat4 } from "../../src/core/mat4";
import * as quat from "../../src/core/quat";
import type { Quat } from "../../src/core/quat";
import * as vec3 from "../../src/core/vec3";
import type { Vec3 } from "../../src/core/vec3";
import * as mulberry32 from "../../src/random/mulberry32";
import * as viewMat4 from "../../src/view/mat4";
import * as viewVec3 from "../../src/view/vec3";
import { view } from "../../src/view/view";

// Scene graph update over packed columns, the layout an ECS stores tuple fields in. Each column
// is one array with every node's components side by side. Per node: integrate position, compose
// the local TRS matrix, then multiply by the parent's world matrix in a 4-ary tree.
//
// "copied" marshals each operand into a scratch tuple and back, which is how packed data reaches
// math's tuple functions. "views" runs math/view on the columns in place.

const N = 4096;
const DELTA = 1 / 60;

type Column = number[] | Float32Array;

function createColumns(typed: boolean) {
  const column = (stride: number): Column =>
    typed ? new Float32Array(N * stride) : new Array(N * stride).fill(0.5);
  const columns = {
    position: column(3),
    velocity: column(3),
    rotation: column(4),
    scale: column(3),
    local: column(16),
    world: column(16),
  };
  const rand = mulberry32.create(42);
  const axis: Vec3 = [0.267261, 0.534522, 0.801784];
  const q = quat.create();
  for (let i = 0; i < N; i++) {
    for (let c = 0; c < 3; c++) {
      columns.position[i * 3 + c] = (mulberry32.sample(rand) - 0.5) * 4;
      columns.velocity[i * 3 + c] = (mulberry32.sample(rand) - 0.5) * 0.01;
      columns.scale[i * 3 + c] = 0.9 + mulberry32.sample(rand) * 0.2;
    }
    quat.setAxisAngle(q, axis, mulberry32.sample(rand) * Math.PI * 2);
    quat.toBuffer(columns.rotation, q, i * 4);
  }
  return columns;
}

function checksum(world: Column): number {
  let sum = 0;
  for (let i = 0; i < N; i++) sum += world[i * 16 + 12] + world[i * 16 + 5];
  return Math.round(sum * 1000) / 1000;
}

function readMat4(out: Mat4, column: Column, offset: number): Mat4 {
  for (let c = 0; c < 16; c++) out[c] = column[offset + c];
  return out;
}

function writeMat4(column: Column, m: Mat4, offset: number): void {
  for (let c = 0; c < 16; c++) column[offset + c] = m[c];
}

function copied(typed: boolean) {
  return function* () {
    const columns = createColumns(typed);
    const position = vec3.create();
    const velocity = vec3.create();
    const rotation = quat.create();
    const scale = vec3.create();
    const local = mat4.create();
    const parent = mat4.create();
    const world = mat4.create();

    const result = yield () => {
      for (let i = 0; i < N; i++) {
        vec3.fromBuffer(position, columns.position, i * 3);
        vec3.fromBuffer(velocity, columns.velocity, i * 3);
        quat.fromBuffer(rotation, columns.rotation, i * 4);
        vec3.fromBuffer(scale, columns.scale, i * 3);

        vec3.scaleAndAdd(position, position, velocity, DELTA);
        vec3.toBuffer(columns.position, position, i * 3);

        mat4.fromRotationTranslationScale(local, rotation, position, scale);
        writeMat4(columns.local, local, i * 16);
        if (i === 0) {
          writeMat4(columns.world, local, 0);
        } else {
          readMat4(parent, columns.world, ((i - 1) >> 2) * 16);
          mat4.multiply(world, parent, local);
          writeMat4(columns.world, world, i * 16);
        }
      }
      return checksum(columns.world);
    };
    return result;
  };
}

function views(typed: boolean) {
  return function* () {
    const columns = createColumns(typed);
    // One view per operand for the whole walk, moved by writing its offset
    const position = view<Vec3>(columns.position);
    const velocity = view<Vec3>(columns.velocity);
    const rotation = view<Quat>(columns.rotation);
    const scale = view<Vec3>(columns.scale);
    const local = view<Mat4>(columns.local);
    const parent = view<Mat4>(columns.world);
    const world = view<Mat4>(columns.world);

    const result = yield () => {
      for (let i = 0; i < N; i++) {
        position.offset = velocity.offset = scale.offset = i * 3;
        rotation.offset = i * 4;
        local.offset = world.offset = i * 16;

        viewVec3.scaleAndAdd(position, position, velocity, DELTA);
        viewMat4.fromRotationTranslationScale(local, rotation, position, scale);
        if (i === 0) {
          viewMat4.copy(world, local);
        } else {
          parent.offset = ((i - 1) >> 2) * 16;
          viewMat4.multiply(world, parent, local);
        }
      }
      return checksum(columns.world);
    };
    return result;
  };
}

group("packed transforms 4096, plain arrays @algo @view", () => {
  bench("copied", copied(false));
  bench("views", views(false));
});

group("packed transforms 4096, Float32Array @algo @view", () => {
  bench("copied", copied(true));
  bench("views", views(true));
});
