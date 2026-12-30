//* Sorting of the admin Clothes / Accessories tables (?sort=likes)

export const LIKES_SORT = "likes";
export type AdminSort = typeof LIKES_SORT;

//* productId -> number of likes; products without likes are missing
export type LikeCounts = Record<string, number>;

//!----- parseAdminSort -----//
//* Only ?sort=likes is known; anything else means the normal order
export const parseAdminSort = (value: unknown): AdminSort | undefined =>
  value === LIKES_SORT ? LIKES_SORT : undefined;

//!----- getLikeCount -----//
export const getLikeCount = (counts: LikeCounts, id: unknown): number =>
  counts[String(id)] ?? 0;

//!----- sortByLikes -----//
//* Most liked first; sort() is stable, so equal counts keep their normal order
export const sortByLikes = <P extends { _id: unknown }>(
  products: P[],
  counts: LikeCounts,
): P[] =>
  [...products].sort(
    (a, b) => getLikeCount(counts, b._id) - getLikeCount(counts, a._id),
  );
