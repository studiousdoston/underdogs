// The one question before anything is deleted or removed. It names what goes away, for example
// confirmRemoval("the color Black", { stock: 18 }) asks "Remove the color Black with 18 pieces in stock?"
// note: a sentence after the question. Returns true if the admin says yes
function confirmRemoval(what, { stock = 0, note = "" } = {}) {
  const pieces = stock === 1 ? "1 piece" : `${stock} pieces`;
  const inStock = stock > 0 ? ` with ${pieces} in stock` : "";
  return confirm(`Remove ${what}${inStock}?${note && ` ${note}`}`);
}

// For the status DELETED, in the lists and on the product page
function confirmProductRemoval(name) {
  return confirmRemoval(name ? `"${name}" from the shop` : "this product from the shop", {
    note: "With the status DELETED customers can't see or buy it.",
  });
}
