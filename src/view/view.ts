import type { MutableArrayLike } from '../core/arrays';

declare const tuple: unique symbol;

/**
 * A tuple that lives inside a larger array: `T`'s elements start at `array[offset]`.
 *
 * Use it for packed storage, where many vectors or matrices sit side by side in one buffer.
 * Every function in `math/view` takes views where its `math` counterpart takes tuples, and
 * reads and writes the buffer in place.
 *
 * Keep a view for as long as the walk it serves and move it by writing `offset`, an integer
 * below 2^31. A view made per element is an allocation per element.
 *
 * Two views may address the same elements, like passing one tuple as both `out` and an input.
 * Views that overlap only in part are not supported.
 */
export type View<T> = {
    array: MutableArrayLike<number>;
    offset: number;
    /** Carries the tuple type so a `View<Vec3>` is not a `View<Quat>`. It never exists at runtime. */
    [tuple]?: T;
};

/**
 * Creates a view of the tuple that starts at `array[offset]`
 *
 * @param array the packed array
 * @param offset the index of the tuple's first element
 * @returns a new view
 */
export function view<T>(array: MutableArrayLike<number>, offset = 0): View<T> {
    return { array, offset };
}
