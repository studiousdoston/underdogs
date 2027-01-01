import { Collab } from "../types/collab.js";
import { isActiveProduct } from "./catalogQuery.js";
import { firstPhotoExpr } from "./productPhoto.js";
import {
  getProductSource,
  PRODUCT_TYPES,
  ProductSource,
} from "./productSources.js";

//* Collab id -> photo
type Photos = Map<string, string>;

//!----- withCollabPhotos -----//
//* A collab without its own image gets the photo of a product, clothes before accessories
export const withCollabPhotos = async (collabs: Collab[]): Promise<Collab[]> => {
  const ids = collabs
    .filter(({ collabImage }) => !collabImage)
    .map(({ _id }) => _id);
  if (!ids.length) return collabs;

  const photos = await Promise.all(
    PRODUCT_TYPES.map((type) => findPhotos(getProductSource(type), ids)),
  );
  return collabs.map((collab) =>
    collab.collabImage
      ? collab
      : { ...collab, collabImage: pickPhoto(photos, String(collab._id)) },
  );
};

//!----- pickPhoto -----//
const pickPhoto = (photos: Photos[], id: string): string | undefined =>
  photos.find((found) => found.has(id))?.get(id);

//!----- findPhotos -----//
//* One query for all collabs: the oldest ACTIVE product of each collab that has a photo
const findPhotos = async (
  { model, prefix }: ProductSource,
  ids: Collab["_id"][],
): Promise<Photos> => {
  const rows = await model
    .aggregate<{ _id: Collab["_id"]; photo: string }>([
      { $match: { collabId: { $in: ids }, ...isActiveProduct(prefix) } },
      { $project: { collabId: 1, photo: firstPhotoExpr(prefix) } },
      { $match: { photo: { $ne: null } } },
      { $sort: { _id: 1 } },
      { $group: { _id: "$collabId", photo: { $first: "$photo" } } },
    ])
    .exec();
  return new Map(rows.map(({ _id, photo }) => [String(_id), photo]));
};
