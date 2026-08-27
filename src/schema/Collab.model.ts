import mongoose, { Schema } from "mongoose";
import { Collab } from "../libs/types/collab.js";

const collabSchema = new Schema<Collab>(
  {
    collabName: {
      type: String,
      required: true,
      trim: true,
    },
    collabSlug: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    collabImage: {
      type: String,
    },
    collabDesc: {
      type: String,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "collabs",
  },
);

const CollabModel = mongoose.model<Collab>("Collab", collabSchema);

export default CollabModel;
