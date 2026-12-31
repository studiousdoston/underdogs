// The stock table of one color box. onChange: called after a size was added or removed
function renderSizes(box, entry, category, onChange) {
  const colorName = ProductState.colorName(entry.color);

  // 1. "After saving", new with every typed character
  function showStockAfter(cell, stock, text) {
    const change = ProductState.readChange(text);
    const isWrong = change === null || stock + change < 0;
    cell.textContent = change === null ? "Not a whole number" : isWrong ? "Not enough" : stock + change;
    cell.classList.toggle("text-[var(--error)]", isWrong);
    cell.classList.toggle("text-[var(--text)]", !isWrong);
  }

  function onRemove(size, stock) {
    const what = `the size ${ProductState.sizeName(size)} of ${colorName}`;
    if (!confirmRemoval(what, { stock })) return;
    ProductState.removeSize(entry, size);
    onChange();
  }

  function createRow(row) {
    const { size } = row;
    const stock = ProductState.stockOf(entry.color, size);
    const fits = ProductState.allowedSizes(category).includes(size);
    const item = copyTemplate("size-template");
    item.dataset.size = size;
    item.querySelector(".size-name").textContent = ProductState.sizeName(size);
    item.querySelector(".wrong-size").classList.toggle("hidden", fits || !category);
    item.querySelector(".stock-now").textContent = stock;

    const input = item.querySelector(".stock-change");
    const after = item.querySelector(".stock-after");
    input.value = row.change;
    input.setAttribute("aria-label", `Add or remove ${colorName} ${ProductState.sizeName(size)}`);
    input.addEventListener("input", () => {
      row.change = input.value;
      showStockAfter(after, stock, row.change);
    });
    showStockAfter(after, stock, row.change);

    item.querySelector(".remove-size").addEventListener("click", () => onRemove(size, stock));
    return item;
  }

  // 2. Draw
  box.querySelector(".size-list").replaceChildren(...entry.sizes.map(createRow));
  const label = category ? "Add size" : "Choose a category to add sizes";
  const picker = createPicker(label, ProductState.freeSizes(entry, category), (size) => {
    ProductState.addSize(entry, size);
    onChange();
  });
  box.querySelector(".add-size").replaceChildren(picker);
}
