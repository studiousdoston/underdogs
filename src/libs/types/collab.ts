import { ObjectId } from "mongoose";

export interface Collab {
  _id: ObjectId;
  collabName: string;
  collabSlug: string;
  collabImage?: string;
  collabDesc?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CollabInput {
  collabName: string;
  collabSlug: string;
  collabImage?: string;
  collabDesc?: string;
  isActive?: boolean;
}

export interface CollabUpdateInput {
  collabName?: string;
  collabSlug?: string;
  collabImage?: string;
  collabDesc?: string;
  isActive?: boolean;
}
