import { ObjectId } from "mongoose";

export interface MenuProduct {
  _id: ObjectId;
  name: string;
  photo: string;
}

//* One part of the hover menu. product: the newest one with a photo
export interface MenuSection {
  categories: string[];
  hasSale: boolean;
  product: MenuProduct | null;
}

export interface MenuCollab {
  name: string;
  slug: string;
  photo: string | null;
}

export interface Menu {
  men: MenuSection;
  women: MenuSection;
  accessories: MenuSection;
  collabs: MenuCollab[];
}
