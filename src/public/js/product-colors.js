// All color boxes and "Add color". Everything is drawn again after a change; the data is in ProductState.
// onEdit: called when the admin changed something here
function renderColors(category, onEdit) {
  function onChange() {
    onEdit();
    renderColors(category, onEdit);
  }

  function onRemove(entry) {
    const what = `the color ${ProductState.colorName(entry.color)}`;
    if (!confirmRemoval(what, { stock: ProductState.colorStock(entry) })) return;
    ProductState.removeColor(entry);
    onChange();
  }

  function createBox(entry) {
    const box = copyTemplate("color-template");
    box.dataset.color = entry.color;
    box.querySelector(".color-name").textContent = ProductState.colorName(entry.color);
    box.querySelector(".remove-color").addEventListener("click", () => onRemove(entry));
    renderPhotos(box, entry, onChange);
    renderSizes(box, entry, category, onChange);
    return box;
  }

  const boxes = ProductState.getColors().map(createBox);
  document.getElementById("color-list").replaceChildren(...boxes);

  const picker = createPicker("Add color", ProductState.freeColors(), (color) => {
    ProductState.addColor(color);
    onChange();
  });
  document.getElementById("add-color").replaceChildren(picker);
}
