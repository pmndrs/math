import type { Const } from '../core/const';
import type { Mat4 } from '../core/mat4';
import type { Vec3 } from '../core/vec3';
import * as vec3 from '../core/vec3';
import type { Sphere } from './sphere';

/**
 * A plane in 3D space
 * normal - a unit length vector defining the normal of the plane.
 * constant - the signed distance from the origin to the plane.
 */
export type Plane3 = { normal: Vec3; constant: number };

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
 * Transforms a plane by a 4x4 matrix, including non-uniform scale, mirroring and perspective.
 * The result is normalized, and points in front of the plane stay in front of it.
 *
 * A singular matrix has no unique answer: a matrix that flattens space onto a plane gives that plane,
 * or the plane with its normal transformed as a direction when it's edge-on to the flattening.
 * @param out - The output plane
 * @param plane - The plane to transform
 * @param matrix - The transformation matrix
 * @returns The transformed plane
 */
export function transform(out: Plane3, plane: Const<Plane3>, matrix: Const<Mat4>): Plane3 {
    const nx = plane.normal[0];
    const ny = plane.normal[1];
    const nz = plane.normal[2];
    const d = plane.constant;

    const a00 = matrix[0];
    const a01 = matrix[1];
    const a02 = matrix[2];
    const a03 = matrix[3];
    const a10 = matrix[4];
    const a11 = matrix[5];
    const a12 = matrix[6];
    const a13 = matrix[7];
    const a20 = matrix[8];
    const a21 = matrix[9];
    const a22 = matrix[10];
    const a23 = matrix[11];
    const a30 = matrix[12];
    const a31 = matrix[13];
    const a32 = matrix[14];
    const a33 = matrix[15];

    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;

    // planes transform by the inverse transpose, which is the cofactor matrix over the determinant.
    // the result is normalized, so the determinant only matters for its sign.
    let x =
        (a11 * b11 - a12 * b10 + a13 * b09) * nx +
        (a02 * b10 - a01 * b11 - a03 * b09) * ny +
        (a31 * b05 - a32 * b04 + a33 * b03) * nz +
        (a22 * b04 - a21 * b05 - a23 * b03) * d;
    let y =
        (a12 * b08 - a10 * b11 - a13 * b07) * nx +
        (a00 * b11 - a02 * b08 + a03 * b07) * ny +
        (a32 * b02 - a30 * b05 - a33 * b01) * nz +
        (a20 * b05 - a22 * b02 + a23 * b01) * d;
    let z =
        (a10 * b10 - a11 * b08 + a13 * b06) * nx +
        (a01 * b08 - a00 * b10 - a03 * b06) * ny +
        (a30 * b04 - a31 * b02 + a33 * b00) * nz +
        (a21 * b02 - a20 * b04 - a23 * b00) * d;
    let w =
        (a11 * b07 - a10 * b09 - a12 * b06) * nx +
        (a00 * b09 - a01 * b07 + a02 * b06) * ny +
        (a31 * b01 - a30 * b03 - a32 * b00) * nz +
        (a20 * b03 - a21 * b01 + a22 * b00) * d;

    let length = Math.sqrt(x * x + y * y + z * z);

    if (length === 0) {
        // singular and edge-on, or a plane sent to infinity: transform the normal as a direction, through a transformed point
        x = a00 * nx + a10 * ny + a20 * nz;
        y = a01 * nx + a11 * ny + a21 * nz;
        z = a02 * nx + a12 * ny + a22 * nz;
        const pw = a33 - (a03 * nx + a13 * ny + a23 * nz) * d || 1;
        w = ((x * d - a30) * x + (y * d - a31) * y + (z * d - a32) * z) / pw;
        length = Math.sqrt(x * x + y * y + z * z) || 1;
    } else if (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06 < 0) {
        length = -length;
    }

    const scale = 1 / length;
    out.normal[0] = x * scale;
    out.normal[1] = y * scale;
    out.normal[2] = z * scale;
    out.constant = w * scale;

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
