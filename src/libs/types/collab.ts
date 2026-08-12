import { ObjectId } from "mongoose";

export interface Like {
  _id: ObjectId;
  collabName: string;
  collabSlug: string;
  collabDesc?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
