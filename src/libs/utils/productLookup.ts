import { Model, PipelineStage } from "mongoose";
import { getProductSource, PRODUCT_TYPES } from "./productSources.js";

//* Joins for aggregate() on documents with a productId of either type, like reviews and order items

//!----- lookupFields -----//
//* fields: what leaves the other collection, as in $project
export const lookupFields = (
  { collection }: Pick<Model<any>, "collection">,
  localField: string,
  fields: Record<string, 1 | string>,
  as: string,
): PipelineStage.Lookup => ({
  $lookup: {
    from: collection.name,
    localField,
    foreignField: "_id",
    pipeline: [{ $project: fields }],
    as,
  },
});

//!----- productStages -----//
//* Adds product: { _id, name, category }. Missing if the product is gone
export const productStages = (): PipelineStage[] => {
  const sources = PRODUCT_TYPES.map(getProductSource);
  const foundIn = (prefix: string) => `${prefix}Found`;
  return [
    ...sources.map(({ model, prefix }) =>
      lookupFields(
        model,
        "productId",
        { name: `$${prefix}Name`, category: `$${prefix}Category` },
        foundIn(prefix),
      ),
    ),
    {
      $addFields: {
        product: {
          $first: {
            $concatArrays: sources.map(({ prefix }) => `$${foundIn(prefix)}`),
          },
        },
      },
    },
    { $unset: sources.map(({ prefix }) => foundIn(prefix)) },
  ];
};
