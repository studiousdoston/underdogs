// "Size guide" on the product page: the table of the category, or an own table for this product.
// onEdit: called when the admin changed something here
function createProductSizeGuide(onEdit) {
  const byId = (id) => document.getElementById(id);
  const [useCategory, useOwn] = ["use-category-guide", "use-own-guide"].map(byId);
  const [category, gender] = ["category", "gender"].map(byId);
  const editor = createSizeGuideEditor(byId("own-size-guide"), {
    maxMeasurements: ProductState.maxMeasurements,
    onEdit,
  });

  // 1. The table of the chosen category and "for"
  const findCategoryGuide = () => ProductState.findSizeGuide(category.value, gender.value);
  const label = () => `${ProductState.categoryName(category.value)}, ${gender.selectedOptions[0].text}`;

  function describeCategoryGuide() {
    if (!category.value) return "Choose a category first.";
    if (findCategoryGuide()) return "Customers see the table of the category.";
    return `There is no table for ${label()} yet, so customers don't see a size guide for this product.`;
  }

  // 2. Draw
  function show() {
    const link = byId("category-guide-link");
    byId("category-guide-label").textContent = category.value
      ? `Use the table for ${label()}`
      : "Use the table for the category";
    byId("category-guide-note").textContent = useOwn.checked
      ? "Customers see only this table. It is saved together with the product."
      : describeCategoryGuide();
    link.href = ProductState.sizeGuideUrl(category.value, gender.value);
    link.classList.toggle("hidden", useOwn.checked || !category.value);
    useOwn.disabled = !category.value && !useOwn.checked;
    byId("own-size-guide").classList.toggle("hidden", !useOwn.checked);
  }

  function load() {
    const own = ProductState.field("SizeGuide");
    useOwn.checked = Boolean(own);
    useCategory.checked = !own;
    editor.load(own, ProductState.guideSizes(category.value));
    show();
  }

  // 3. Changes
  // The own table starts as a copy of the one of the category
  function onUseOwn() {
    editor.load(findCategoryGuide(), ProductState.guideSizes(category.value));
    onEdit();
    show();
  }

  function onUseCategory() {
    const what = `the own table of this product${editor.withNumbers()}`;
    const note = findCategoryGuide()
      ? `Customers then see the table for ${label()}.`
      : "Customers then don't see a size guide for this product.";
    if (confirmRemoval(what, { note })) onEdit();
    else useOwn.checked = true;
    show();
  }

  // Before the category changes: numbers of sizes that don't fit the new one would be lost. False if the answer is no
  function confirmCategory() {
    if (!useOwn.checked) return true;
    const lost = editor.findLostSizes(ProductState.guideSizes(category.value));
    if (!lost.length) return true;
    const names = lost.map(({ name }) => name).join(", ");
    return confirmRemoval(`the numbers for ${names} from the own size guide`, {
      note: "These sizes don't fit the new category.",
    });
  }

  function onCategoryChanged() {
    editor.setSizes(ProductState.guideSizes(category.value));
    show();
  }

  useOwn.addEventListener("change", onUseOwn);
  useCategory.addEventListener("change", onUseCategory);
  gender.addEventListener("change", show);

  // read gives null without an own table
  return { load, confirmCategory, onCategoryChanged, showWrong: editor.showWrong, read: () => (useOwn.checked ? editor.read() : null) };
}
