import type { Const } from '../core/const';
import { EPSILON } from '../core/scalar';
import type { Vec3 } from '../core/vec3';

/** A sphere in 3D space */
export type Sphere = { center: Vec3; radius: number };

/**
 * Creates a new sphere with a default center 0,0,0 and radius 1
 * @returns A new sphere.
 */
export function create(): Sphere {
    return { center: [0, 0, 0], radius: 1 };
}

/**
 * Clones a Sphere
 * @param sphere - A Sphere to clone
 * @returns a clone of sphere
 */
export function clone(sphere: Const<Sphere>): Sphere {
    return { center: [sphere.center[0], sphere.center[1], sphere.center[2]], radius: sphere.radius };
}

/**
 * Copies a Sphere to another Sphere
 * @param out the output Sphere
 * @param sphere the input Sphere
 * @returns the output Sphere
 */
export function copy(out: Sphere, sphere: Const<Sphere>): Sphere {
    out.center[0] = sphere.center[0];
    out.center[1] = sphere.center[1];
    out.center[2] = sphere.center[2];
    out.radius = sphere.radius;
    return out;
}

/**
 * Sets the center and radius of a Sphere
 * @param out - The output Sphere
 * @param center - The center point
 * @param radius - The radius
 * @returns The updated Sphere
 */
export function set(out: Sphere, center: Const<Vec3>, radius: number): Sphere {
    out.center[0] = center[0];
    out.center[1] = center[1];
    out.center[2] = center[2];
    out.radius = radius;
    return out;
}

/**
 * Returns whether or not the spheres have exactly the same center and radius (when compared with ===)
 * @param a - The first sphere
 * @param b - The second sphere
 * @returns True if the spheres are equal, false otherwise
 */
export function exactEquals(a: Const<Sphere>, b: Const<Sphere>): boolean {
    return a.center[0] === b.center[0] && a.center[1] === b.center[1] && a.center[2] === b.center[2] && a.radius === b.radius;
}

/**
 * Returns whether or not the spheres have approximately the same center and radius
 * @param a - The first sphere
 * @param b - The second sphere
 * @returns True if the spheres are equal, false otherwise
 */
export function equals(a: Const<Sphere>, b: Const<Sphere>): boolean {
    const a0 = a.center[0];
    const a1 = a.center[1];
    const a2 = a.center[2];
    const ar = a.radius;
    const b0 = b.center[0];
    const b1 = b.center[1];
    const b2 = b.center[2];
    const br = b.radius;
    return (
        Math.abs(a0 - b0) <= EPSILON * Math.max(1.0, Math.abs(a0), Math.abs(b0)) &&
        Math.abs(a1 - b1) <= EPSILON * Math.max(1.0, Math.abs(a1), Math.abs(b1)) &&
        Math.abs(a2 - b2) <= EPSILON * Math.max(1.0, Math.abs(a2), Math.abs(b2)) &&
        Math.abs(ar - br) <= EPSILON * Math.max(1.0, Math.abs(ar), Math.abs(br))
    );
}

/**
 * Sets the sphere to enclose a set of points. The center is the center of the points' bounding box
 * and the radius is the distance to the farthest point. This is fast and always encloses every point,
 * but is not the minimal enclosing sphere.
 *
 * With no points (n <= 0) the sphere is set to the origin with radius 0.
 * NaN coordinates are not supported and give an unspecified result.
 *
 * @param out the sphere to store the result
 * @param points points as a flat array `[x0, y0, z0, x1, y1, z1, ...]`
 * @param n number of points to read from `points`
 * @returns out
 */
export function setFromPoints(out: Sphere, points: readonly number[], n: number): Sphere {
    if (n <= 0) {
        out.center[0] = 0;
        out.center[1] = 0;
        out.center[2] = 0;
        out.radius = 0;
        return out;
    }

    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;

    for (let i = 0; i < n; i++) {
        const x = points[i * 3];
        const y = points[i * 3 + 1];
        const z = points[i * 3 + 2];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
    }

    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    let maxSq = 0;
    for (let i = 0; i < n; i++) {
        const dx = points[i * 3] - cx;
        const dy = points[i * 3 + 1] - cy;
        const dz = points[i * 3 + 2] - cz;
        const sq = dx * dx + dy * dy + dz * dz;
        if (sq > maxSq) maxSq = sq;
    }

    out.center[0] = cx;
    out.center[1] = cy;
    out.center[2] = cz;
    // sqrt can round down so that radius * radius < maxSq and the farthest point tests as outside.
    // one relative epsilon step up is enough to cover that rounding.
    const radius = Math.sqrt(maxSq);
    out.radius = radius * radius < maxSq ? radius * (1 + Number.EPSILON) : radius;
    return out;
}

/**
 * Expands a Sphere by the least amount needed to also enclose a point
 * The center moves toward the point. A sphere with radius 0 is treated as a single point at its center.
 * NaN or infinite coordinates, and negative radii, are not supported and give an unspecified result.
 * @param out - The output Sphere
 * @param sphere - The input Sphere
 * @param point - The point to include
 * @returns The expanded Sphere
 */
export function expandByPoint(out: Sphere, sphere: Const<Sphere>, point: Const<Vec3>): Sphere {
    const c = sphere.center;
    return enclose(out, c[0], c[1], c[2], sphere.radius, point[0], point[1], point[2], 0);
}

/**
 * Computes the smallest Sphere that encloses two spheres
 * NaN or infinite coordinates, and negative radii, are not supported and give an unspecified result.
 * @param out - The output Sphere
 * @param sphereA - The first Sphere
 * @param sphereB - The second Sphere
 * @returns The union Sphere
 */
export function union(out: Sphere, sphereA: Const<Sphere>, sphereB: Const<Sphere>): Sphere {
    const a = sphereA.center;
    const b = sphereB.center;
    return enclose(out, a[0], a[1], a[2], sphereA.radius, b[0], b[1], b[2], sphereB.radius);
}

function enclose(
    out: Sphere,
    ax: number,
    ay: number,
    az: number,
    ar: number,
    bx: number,
    by: number,
    bz: number,
    br: number,
): Sphere {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const sq = dx * dx + dy * dy + dz * dz;

    // one sphere already encloses the other, this also covers equal centers
    const k = ar - br;
    if (sq <= k * k) {
        out.center[0] = k >= 0 ? ax : bx;
        out.center[1] = k >= 0 ? ay : by;
        out.center[2] = k >= 0 ? az : bz;
        out.radius = k >= 0 ? ar : br;
        return out;
    }

    const d = Math.sqrt(sq);
    let r = (d + ar + br) * 0.5;
    const t = (r - ar) / d;
    const ox = ax + dx * t;
    const oy = ay + dy * t;
    const oz = az + dz * t;

    // rounding in the new center and radius can leave part of either input just outside.
    // grow until each input fits, with the same sqrt guard as setFromPoints.
    r = fit(r, ax - ox, ay - oy, az - oz, ar);
    r = fit(r, bx - ox, by - oy, bz - oz, br);

    out.center[0] = ox;
    out.center[1] = oy;
    out.center[2] = oz;
    out.radius = r;
    return out;
}

function fit(r: number, ex: number, ey: number, ez: number, er: number): number {
    const sq = ex * ex + ey * ey + ez * ez;
    const k = r - er;
    if (k >= 0 && k * k >= sq) return r;
    r = Math.sqrt(sq) + er;
    const kd = r - er;
    return kd * kd < sq ? r * (1 + Number.EPSILON) : r;
}

/**
 * Returns true if a point lies inside (or on the surface of) the sphere.
 *
 * @param sphere the sphere
 * @param point the point to test
 * @returns true if the point is within the sphere's radius
 */
export function containsPoint(sphere: Const<Sphere>, point: Const<Vec3>): boolean {
    const dx = point[0] - sphere.center[0];
    const dy = point[1] - sphere.center[1];
    const dz = point[2] - sphere.center[2];
    return dx * dx + dy * dy + dz * dz <= sphere.radius * sphere.radius;
}

/**
 * Test intersection between two spheres. Spheres that touch count as intersecting.
 */
export function intersectsSphere(sphereA: Const<Sphere>, sphereB: Const<Sphere>): boolean {
    const dx = sphereB.center[0] - sphereA.center[0];
    const dy = sphereB.center[1] - sphereA.center[1];
    const dz = sphereB.center[2] - sphereA.center[2];
    const r = sphereA.radius + sphereB.radius;
    return dx * dx + dy * dy + dz * dz <= r * r;
}
