import { ColorFileEntry, readColorFile, writeColorFile } from "./colorFile.js";
import { getImages, loadProducts, StoredProduct } from "../shared/products.js";

//!----- toColorFileEntry -----//
const toColorFileEntry = (
  product: StoredProduct,
  color: string | null,
): ColorFileEntry => ({
  id: product.id,
  type: product.source.type,
  name: product.doc[product.source.name],
  image: getImages(product)[0] ?? null,
  color,
});

//!----- findUnknownEntries -----//
//* Filled-in entries without a product here (e.g. another database): never thrown away
const findUnknownEntries = (
  saved: ColorFileEntry[],
  products: StoredProduct[],
): ColorFileEntry[] => {
  const ids = new Set(products.map((product) => product.id));
  return saved.filter((entry) => entry.color && !ids.has(entry.id));
};

//!----- listProducts -----//
//* Only reads the database; colors that are already filled in stay in the file
const listProducts = async (): Promise<string[]> => {
  const saved = readColorFile();
  const colorById = new Map(saved.map((entry) => [entry.id, entry.color]));

  const products = await loadProducts();
  const entries = products.map((product) =>
    toColorFileEntry(product, colorById.get(product.id) ?? null),
  );
  const unknown = findUnknownEntries(saved, products);
  const file = writeColorFile([...entries, ...unknown]);

  return [
    `Products: ${entries.length}`,
    `Without a color in the file: ${entries.filter((entry) => !entry.color).length}`,
    `Kept entries without a product in this database: ${unknown.length}`,
    `File: ${file}`,
  ];
};

export default listProducts;
