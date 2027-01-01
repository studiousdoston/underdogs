import { ClientSession } from "mongoose";
import { AccessoryCategory } from "../../libs/enums/accessory.enum.js";
import { ClothCategory, ClothSize } from "../../libs/enums/cloth.enum.js";
import { ProductGender } from "../../libs/enums/product.enum.js";
import {
  SizeGuide,
  SizeGuidePlace,
  SizeGuideTable,
} from "../../libs/types/sizeGuide.js";
import { formatSize } from "../../libs/utils/productFormat.js";
import { getProductSource } from "../../libs/utils/productSources.js";
import { toSizeGuideTable } from "../../libs/utils/sizeGuideInput.js";
import { formatPlace } from "../../libs/utils/sizeGuidePlace.js";
import { getGuideSizes, hasNumber } from "../../libs/utils/sizeGuideTable.js";
import SizeGuideModel from "../../schema/SizeGuide.model.js";
import { Change, Plan, previewOrWrite } from "../shared/plan.js";

//* Name, cm of the first size (XS has no start values), and how much more each next size is
type Measurement = [name: string, first: number, step: number];

type GuideKey = Pick<SizeGuide, "productType" | "category" | "gender">;

interface StartTable {
  key: GuideKey;
  label: string;
  table: SizeGuideTable;
}

//* S, M, L, XL, XXL. The XS row stays empty
const MEN_CLOTHES: Partial<Record<ClothCategory, Measurement[]>> = {
  [ClothCategory.SHIRTS]: [
    ["Length", 70, 2],
    ["Chest width", 52, 3],
    ["Shoulder", 46, 2],
    ["Sleeve", 21, 1],
  ],
  [ClothCategory.SLEEVES]: [
    ["Length", 68, 2],
    ["Chest width", 48, 3],
    ["Shoulder", 43, 2],
    ["Sleeve", 62, 1],
  ],
  [ClothCategory.TANKS]: [
    ["Length", 68, 2],
    ["Chest width", 48, 3],
  ],
  [ClothCategory.COMPRESSIONS]: [
    ["Length", 66, 2],
    ["Chest width", 42, 3],
    ["Shoulder", 40, 2],
    ["Sleeve", 19, 1],
  ],
  [ClothCategory.HOODIES]: [
    ["Length", 68, 2],
    ["Chest width", 58, 3],
    ["Shoulder", 55, 2],
    ["Sleeve", 60, 1],
  ],
  [ClothCategory.JACKETS]: [
    ["Length", 68, 2],
    ["Chest width", 56, 3],
    ["Shoulder", 47, 2],
    ["Sleeve", 63, 1],
  ],
  [ClothCategory.SHORTS]: [
    ["Length", 44, 1],
    ["Waist width", 36, 2.5],
    ["Hip width", 52, 2.5],
  ],
  [ClothCategory.PANTS]: [
    ["Length", 102, 1],
    ["Waist width", 38, 2.5],
    ["Hip width", 52, 2.5],
    ["Thigh width", 31, 1.5],
  ],
  [ClothCategory.JOGGERS]: [
    ["Length", 100, 2],
    ["Waist width", 35, 2.5],
    ["Hip width", 53, 2.5],
    ["Thigh width", 32, 1.5],
  ],
};

//* 240 to 300
const SHOES: Measurement[] = [["Foot length", 24, 1]];

//!----- toStartTable -----//
//* Checked with the same rules as a table from the admin page
const toStartTable = (
  { type, category, gender }: SizeGuidePlace,
  measurements: Measurement[],
): StartTable => {
  const source = getProductSource(type);
  const sizes = getGuideSizes(source.rules, category);
  const filledSizes = sizes.filter((size) => size !== ClothSize.XS);
  const raw = {
    measurements: measurements.map(([name]) => name),
    rows: filledSizes.map((size, index) => ({
      size,
      values: measurements.map(([, first, step]) => first + index * step),
    })),
  };
  return {
    key: { productType: source.type, category, gender },
    label: `${source.names.list}: ${formatPlace(category, gender)}`,
    table: toSizeGuideTable(raw, sizes),
  };
};

const START_TABLES: StartTable[] = [
  ...Object.entries(MEN_CLOTHES).map(([category, measurements]) =>
    toStartTable(
      { type: "cloth", category, gender: ProductGender.MEN },
      measurements,
    ),
  ),
  toStartTable(
    {
      type: "accessory",
      category: AccessoryCategory.SHOES,
      gender: ProductGender.UNISEX,
    },
    SHOES,
  ),
];

//!----- isSameKey -----//
const isSameKey = (a: GuideKey, b: GuideKey): boolean =>
  a.productType === b.productType &&
  a.category === b.category &&
  a.gender === b.gender;

//!----- toChange -----//
//* Written without Mongoose, so with the fields that Mongoose would add
const toChange = ({ key, table }: StartTable): Change => {
  const now = new Date();
  return {
    source: { model: SizeGuideModel },
    operation: {
      insertOne: {
        document: { ...key, ...table, createdAt: now, updatedAt: now, __v: 0 },
      },
    },
  };
};

//!----- describeTable -----//
//* Without the empty rows
const describeTable = ({ label, table }: StartTable): string[] => {
  const rows = table.rows.filter(hasNumber);
  return [
    `${label} (${rows.map(({ size }) => formatSize(size)).join(", ")})`,
    ...table.measurements.map(
      (name, index) =>
        `  ${name}: ${rows.map(({ values }) => values[index]).join(", ")}`,
    ),
  ];
};

//!----- planStart -----//
const planStart = async (session?: ClientSession): Promise<Plan> => {
  const existing = await SizeGuideModel.find()
    .select("productType category gender")
    .session(session ?? null)
    .lean<GuideKey[]>()
    .exec();
  const isThere = ({ key }: StartTable): boolean =>
    existing.some((guide) => isSameKey(guide, key));
  const toCreate = START_TABLES.filter((table) => !isThere(table));
  const skipped = START_TABLES.filter(isThere);

  return {
    changes: toCreate.map(toChange),
    details: toCreate.flatMap(describeTable),
    summary: [
      `Tables to create: ${toCreate.length}`,
      `Skipped, already there: ${skipped.length}`,
      ...skipped.map(({ label }) => `  ${label}`),
    ],
  };
};

//!----- createStartSizes -----//
//* No backup: it only adds tables and never changes one
const createStartSizes = (write: boolean): Promise<string[]> =>
  previewOrWrite("start", write, planStart, { backup: false });

export default createStartSizes;
