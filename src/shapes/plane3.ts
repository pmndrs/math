import type { Const } from '../core/const';
import type { Mat4 } from '../core/mat4';
import * as mat4 from '../core/mat4';
import type { Vec3 } from '../core/vec3';
import * as vec3 from '../core/vec3';
import type { Sphere } from './sphere';

/**
 * A plane in 3D space
 * normal - a unit length vector defining the normal of the plane.
 * constant - the signed distance from the origin to the plane.
 */
export type Plane3 = { normal: Vec3; constant: number };

const _transform_inverse = /* @__PURE__ */ mat4.create();

/**
 * Creates a new plane with normal (0, 1, 0) and constant 0
 * @returns A new plane
 */
export function create(): Plane3 {
    return { normal: [0, 1, 0], constant: 0 };
}

/**
 * Creates a plane from a normal and constant
 * @param out - The output plane
 * @param normal - The plane normal (should be unit length)
 * @param constant - The signed distance from origin
 * @returns The output plane
 */
export function fromNormalAndConstant(out: Plane3, normal: Const<Vec3>, constant: number): Plane3 {
    vec3.copy(out.normal, normal);
    out.constant = constant;
    return out;
}

/**
 * Creates a plane from a normal and a point on the plane
 * @param out - The output plane
 * @param normal - The plane normal (should be unit length)
 * @param point - A point on the plane
 * @returns The output plane
 */
export function fromNormalAndPoint(out: Plane3, normal: Const<Vec3>, point: Const<Vec3>): Plane3 {
    vec3.copy(out.normal, normal);
    out.constant = -vec3.dot(normal, point);
    return out;
}

/**
 * Creates a plane from three coplanar points
 * @param out - The output plane
 * @param a - First point
 * @param b - Second point
 * @param c - Third point
 * @returns The output plane
 */
export function fromCoplanarPoints(out: Plane3, a: Const<Vec3>, b: Const<Vec3>, c: Const<Vec3>): Plane3 {
    const ax = a[0];
    const ay = a[1];
    const az = a[2];

    // edge vectors v1 = b - a, v2 = c - a
    const v1x = b[0] - ax;
    const v1y = b[1] - ay;
    const v1z = b[2] - az;
    const v2x = c[0] - ax;
    const v2y = c[1] - ay;
    const v2z = c[2] - az;

    // normal = normalize(v1 × v2) (matches vec3.normalize: zero-length stays zero)
    let nx = v1y * v2z - v1z * v2y;
    let ny = v1z * v2x - v1x * v2z;
    let nz = v1x * v2y - v1y * v2x;
    let len = nx * nx + ny * ny + nz * nz;
    if (len > 0) {
        len = 1 / Math.sqrt(len);
    }
    nx *= len;
    ny *= len;
    nz *= len;

    out.normal[0] = nx;
    out.normal[1] = ny;
    out.normal[2] = nz;
    out.constant = -(nx * ax + ny * ay + nz * az);

    return out;
}

/**
 * Clones a plane
 * @param plane - The plane to clone
 * @returns A new plane
 */
export function clone(plane: Const<Plane3>): Plane3 {
    return {
        normal: vec3.clone(plane.normal),
        constant: plane.constant,
    };
}

/**
 * Copies one plane to another
 * @param out - The output plane
 * @param plane - The source plane
 * @returns The output plane
 */
export function copy(out: Plane3, plane: Const<Plane3>): Plane3 {
    vec3.copy(out.normal, plane.normal);
    out.constant = plane.constant;
    return out;
}

/**
 * Normalizes a plane (ensures the normal vector is unit length)
 * @param out - The output plane
 * @param plane - The input plane
 * @returns The normalized plane
 */
export function normalize(out: Plane3, plane: Const<Plane3>): Plane3 {
    const invMagnitude = 1.0 / vec3.length(plane.normal);
    vec3.scale(out.normal, plane.normal, invMagnitude);
    out.constant = plane.constant * invMagnitude;
    return out;
}

/**
 * Negates a plane (flips the normal and constant)
 * @param out - The output plane
 * @param plane - The input plane
 * @returns The negated plane
 */
export function negate(out: Plane3, plane: Const<Plane3>): Plane3 {
    vec3.negate(out.normal, plane.normal);
    out.constant = -plane.constant;
    return out;
}

/**
 * Offsets a plane by a distance along its normal
 * @param out - The output plane
 * @param plane - The input plane
 * @param distance - The distance to offset (positive = in direction of normal)
 * @returns The offset plane
 */
export function offset(out: Plane3, plane: Const<Plane3>, distance: number): Plane3 {
    vec3.copy(out.normal, plane.normal);
    out.constant = plane.constant - distance;
    return out;
}

/**
 * Calculates the signed distance from a point to the plane
 * @param plane - The plane
 * @param point - The point
 * @returns The signed distance (positive = in direction of normal)
 */
export function distanceToPoint(plane: Const<Plane3>, point: Const<Vec3>): number {
    return vec3.dot(plane.normal, point) + plane.constant;
}

/**
 * Projects a point onto the plane
 * @param out - The output point
 * @param plane - The plane
 * @param point - The point to project
 * @returns The projected point
 */
export function projectPoint(out: Vec3, plane: Const<Plane3>, point: Const<Vec3>): Vec3 {
    const distance = distanceToPoint(plane, point);
    return vec3.scaleAndAdd(out, point, plane.normal, -distance);
}

/**
 * Transforms a plane that's edge-on to the direction an affine matrix flattens, e.g. with a zero scale.
 * The plane collapses to a line, so this gives the plane through it that's perpendicular to the flattened surface.
 * Returns false, leaving `out` as is, if the matrix doesn't flatten space onto a surface.
 */
function transformFlattened(out: Plane3, plane: Const<Plane3>, matrix: Const<Mat4>): boolean {
    // The surface normal is the largest cross product of two columns.
    let ux = 0;
    let uy = 0;
    let uz = 0;
    let uSq = 0;
    let first = 0;
    let det = 0;
    let detSize = 0;
    for (let k = 0; k < 3; k++) {
        const i = k * 4;
        const j = ((k + 1) % 3) * 4;
        const x0 = matrix[i + 1] * matrix[j + 2];
        const x1 = matrix[i + 2] * matrix[j + 1];
        const y0 = matrix[i + 2] * matrix[j];
        const y1 = matrix[i] * matrix[j + 2];
        const z0 = matrix[i] * matrix[j + 1];
        const z1 = matrix[i + 1] * matrix[j];
        const x = x0 - x1;
        const y = y0 - y1;
        const z = z0 - z1;
        const lengthSq = x * x + y * y + z * z;
        if (lengthSq > uSq) {
            ux = x;
            uy = y;
            uz = z;
            uSq = lengthSq;
            first = k;
        }
        if (k === 0) {
            det = matrix[8] * x + matrix[9] * y + matrix[10] * z;
            detSize =
                Math.abs(matrix[8]) * (Math.abs(x0) + Math.abs(x1)) +
                Math.abs(matrix[9]) * (Math.abs(y0) + Math.abs(y1)) +
                Math.abs(matrix[10]) * (Math.abs(z0) + Math.abs(z1));
        }
    }

    // A determinant above its own rounding error means the matrix is invertible.
    if (Math.abs(det) > detSize * 3e-14 || !(uSq > 1e-270 && uSq < Infinity)) {
        return false;
    }

    // Cross the direction of the line with the surface normal.
    const second = (first + 1) % 3;
    const i = first * 4;
    const j = second * 4;
    const ni = plane.normal[first];
    const nj = plane.normal[second];
    const vx = ni * matrix[j] - nj * matrix[i];
    const vy = ni * matrix[j + 1] - nj * matrix[i + 1];
    const vz = ni * matrix[j + 2] - nj * matrix[i + 2];
    const uScale = 1 / Math.sqrt(uSq);
    let nx = (vy * uz - vz * uy) * uScale;
    let ny = (vz * ux - vx * uz) * uScale;
    let nz = (vx * uy - vy * ux) * uScale;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (length === 0) {
        return false;
    }
    nx /= length;
    ny /= length;
    nz /= length;

    // The line goes through the transformed closest point to the origin.
    const px = -plane.constant * plane.normal[0];
    const py = -plane.constant * plane.normal[1];
    const pz = -plane.constant * plane.normal[2];
    out.constant = -(
        nx * (matrix[0] * px + matrix[4] * py + matrix[8] * pz + matrix[12]) +
        ny * (matrix[1] * px + matrix[5] * py + matrix[9] * pz + matrix[13]) +
        nz * (matrix[2] * px + matrix[6] * py + matrix[10] * pz + matrix[14])
    );
    out.normal[0] = nx;
    out.normal[1] = ny;
    out.normal[2] = nz;
    return true;
}

/**
 * Transforms a plane by a 4x4 matrix
 * @param out - The output plane
 * @param plane - The plane to transform
 * @param matrix - The transformation matrix
 * @returns The transformed plane
 */
export function transform(out: Plane3, plane: Const<Plane3>, matrix: Const<Mat4>): Plane3 {
    const inx = plane.normal[0];
    const iny = plane.normal[1];
    const inz = plane.normal[2];
    const d = plane.constant;

    if (matrix[3] === 0 && matrix[7] === 0 && matrix[11] === 0 && matrix[15] === 1) {
        // Affine: the inverse transpose of the 3x3 is its cofactors over its determinant, and normalizing
        // cancels the determinant except for its sign, so there's no need to invert.
        const ax = matrix[0];
        const ay = matrix[1];
        const az = matrix[2];
        const bx = matrix[4];
        const by = matrix[5];
        const bz = matrix[6];
        const cx = matrix[8];
        const cy = matrix[9];
        const cz = matrix[10];

        const bcx = by * cz - bz * cy;
        const bcy = bz * cx - bx * cz;
        const bcz = bx * cy - by * cx;
        const det = ax * bcx + ay * bcy + az * bcz;

        const cax = cy * az - cz * ay;
        const cay = cz * ax - cx * az;
        const caz = cx * ay - cy * ax;
        const abx = ay * bz - az * by;
        const aby = az * bx - ax * bz;
        const abz = ax * by - ay * bx;

        const x = bcx * inx + cax * iny + abx * inz;
        const y = bcy * inx + cay * iny + aby * inz;
        const z = bcz * inx + caz * iny + abz * inz;
        const lengthSq = x * x + y * y + z * z;
        const m = ax * ax + ay * ay + az * az + bx * bx + by * by + bz * bz + cx * cx + cy * cy + cz * cz;

        // Skip results that are only rounding error, and scales extreme enough to underflow or overflow.
        if (lengthSq > m * m * 1e-28 && lengthSq > 1e-270) {
            const scale = (det < 0 ? -1 : 1) / Math.sqrt(lengthSq);
            const nx = x * scale;
            const ny = y * scale;
            const nz = z * scale;
            out.normal[0] = nx;
            out.normal[1] = ny;
            out.normal[2] = nz;
            out.constant = d * (det * scale) - (nx * matrix[12] + ny * matrix[13] + nz * matrix[14]);
            return out;
        }

        if (transformFlattened(out, plane, matrix)) {
            return out;
        }
    }

    // Multiply the plane coefficients by the inverse transpose, reading columns of the inverse.
    const inv = mat4.invert(_transform_inverse, matrix);
    if (inv) {
        const x = inv[0] * inx + inv[1] * iny + inv[2] * inz + inv[3] * d;
        const y = inv[4] * inx + inv[5] * iny + inv[6] * inz + inv[7] * d;
        const z = inv[8] * inx + inv[9] * iny + inv[10] * inz + inv[11] * d;
        if (x !== 0 || y !== 0 || z !== 0) {
            out.normal[0] = x;
            out.normal[1] = y;
            out.normal[2] = z;
            out.constant = inv[12] * inx + inv[13] * iny + inv[14] * inz + inv[15] * d;
            return normalize(out, out);
        }
    }

    // Fall back to transforming a point and direction for singular matrices or planes at infinity.
    const px = inx * -d;
    const py = iny * -d;
    const pz = inz * -d;

    // transform normal (rotation part only)
    let nx = matrix[0] * inx + matrix[4] * iny + matrix[8] * inz;
    let ny = matrix[1] * inx + matrix[5] * iny + matrix[9] * inz;
    let nz = matrix[2] * inx + matrix[6] * iny + matrix[10] * inz;

    // transform the point by the full matrix (matches vec3.transformMat4, incl. w divide)
    let w = matrix[3] * px + matrix[7] * py + matrix[11] * pz + matrix[15];
    w = w || 1.0;
    const tpx = (matrix[0] * px + matrix[4] * py + matrix[8] * pz + matrix[12]) / w;
    const tpy = (matrix[1] * px + matrix[5] * py + matrix[9] * pz + matrix[13]) / w;
    const tpz = (matrix[2] * px + matrix[6] * py + matrix[10] * pz + matrix[14]) / w;

    // normalize transformed normal (matches vec3.normalize)
    let len = nx * nx + ny * ny + nz * nz;
    if (len > 0) {
        len = 1 / Math.sqrt(len);
    }
    nx *= len;
    ny *= len;
    nz *= len;

    out.normal[0] = nx;
    out.normal[1] = ny;
    out.normal[2] = nz;
    out.constant = -(nx * tpx + ny * tpy + nz * tpz);

    return out;
}

/**
 * Tests if a sphere intersects the plane
 * @param plane - The plane
 * @param sphere - The sphere
 * @returns True if they intersect
 */
export function intersectsSphere(plane: Const<Plane3>, sphere: Const<Sphere>): boolean {
    const distance = Math.abs(distanceToPoint(plane, sphere.center));
    return distance <= sphere.radius;
}

/**
 * Tests if two planes are exactly equal
 * @param a - First plane
 * @param b - Second plane
 * @returns True if planes are exactly equal
 */
export function exactEquals(a: Const<Plane3>, b: Const<Plane3>): boolean {
    return vec3.exactEquals(a.normal, b.normal) && a.constant === b.constant;
}

/**
 * Finds the intersection point of three planes
 * @param out - The output point where the three planes intersect
 * @param p1 - First plane
 * @param p2 - Second plane
 * @param p3 - Third plane
 * @returns True if intersection exists, false if planes are degenerate or parallel
 */
export function intersect(out: Vec3, p1: Const<Plane3>, p2: Const<Plane3>, p3: Const<Plane3>): boolean {
    // point = -(d1*(N2×N3) + d2*(N3×N1) + d3*(N1×N2)) / (N1·(N2×N3))
    // Cramer's rule: the three cross products are the columns of adj(M) and are reused
    // between the determinant and the numerator. fully scalar, zero allocations.
    const n1x = p1.normal[0];
    const n1y = p1.normal[1];
    const n1z = p1.normal[2];
    const n2x = p2.normal[0];
    const n2y = p2.normal[1];
    const n2z = p2.normal[2];
    const n3x = p3.normal[0];
    const n3y = p3.normal[1];
    const n3z = p3.normal[2];

    // N2 × N3
    const c1x = n2y * n3z - n2z * n3y;
    const c1y = n2z * n3x - n2x * n3z;
    const c1z = n2x * n3y - n2y * n3x;

    // denominator: N1 · (N2 × N3)
    const denom = n1x * c1x + n1y * c1y + n1z * c1z;

    // planes are parallel or degenerate (determinant is zero)
    if (Math.abs(denom) < 0.000001) {
        return false;
    }

    // N3 × N1
    const c2x = n3y * n1z - n3z * n1y;
    const c2y = n3z * n1x - n3x * n1z;
    const c2z = n3x * n1y - n3y * n1x;

    // N1 × N2
    const c3x = n1y * n2z - n1z * n2y;
    const c3y = n1z * n2x - n1x * n2z;
    const c3z = n1x * n2y - n1y * n2x;

    const d1 = p1.constant;
    const d2 = p2.constant;
    const d3 = p3.constant;
    const s = -1 / denom;

    out[0] = (d1 * c1x + d2 * c2x + d3 * c3x) * s;
    out[1] = (d1 * c1y + d2 * c2y + d3 * c3y) * s;
    out[2] = (d1 * c1z + d2 * c2z + d3 * c3z) * s;

    return true;
}

/**
 * Tests if two planes are equal
 * @param a - First plane
 * @param b - Second plane
 * @returns True if planes are equal
 */
export function equals(a: Const<Plane3>, b: Const<Plane3>): boolean {
    return vec3.equals(a.normal, b.normal) && Math.abs(a.constant - b.constant) < 0.000001;
}
