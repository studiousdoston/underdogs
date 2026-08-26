import mongoose from "mongoose";
import "dotenv/config";
import ClothModel from "../schema/Cloth.model.js";
import AccessoryModel from "../schema/Accessory.model.js";

function stripToUploads(p: string): string {
  const normalized = p.replace(/\\/g, "/");
  const index = normalized.indexOf("/uploads/");
  return index !== -1 ? normalized.slice(index + 1) : normalized;
}

async function run() {
  await mongoose.connect(String(process.env.MONGO_URL));
  console.log("Connected.");

  for (const [name, Model, field] of [
    ["Cloth", ClothModel, "clothImages"],
    ["Accessory", AccessoryModel, "accessoryImages"],
  ] as const) {
    const docs = await (Model as mongoose.Model<any>).find({});
    let updated = 0;

    for (const doc of docs) {
      const images: string[] = (doc as any)[field];
      if (!images?.length) continue;

      const fixed = images.map(stripToUploads);
      const changed = fixed.some((v, i) => v !== images[i]);

      if (changed) {
        (doc as any)[field] = fixed;
        await doc.save();
        updated++;
      }
    }
    console.log(`${name}: updated ${updated} of ${docs.length} docs.`);
  }

  await mongoose.disconnect();
  console.log("Done.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
