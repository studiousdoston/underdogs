import { ObjectId } from "mongoose";

export interface Collab {
  _id: ObjectId;
  collabName: string;
  collabSlug: string;
  collabDesc?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
