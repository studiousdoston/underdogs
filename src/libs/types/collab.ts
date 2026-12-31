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
  collabDesc?: string;
  isActive: boolean;
}

export interface CollabListPage {
  rows: Collab[];
  total: number;
  page: number; // the last page if the asked one doesn't exist
  totalPages: number;
}
