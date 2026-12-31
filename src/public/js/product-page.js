// The product page: the fields at the top, saving, and the question before leaving
document.addEventListener("DOMContentLoaded", () => {
  const byId = (id) => document.getElementById(id);
  const form = byId("product-form");
  const fieldset = byId("product-fields");
  const saveButton = byId("save-button");
  const [status, collab, category] = ["status", "collab", "category"].map(byId);
  const CREATED = "created"; // in the URL after a new product was saved
  const NEW_COLLAB = "new"; // the choice "New collab..."

  let hasChanges = false;
  let lastStatus = "ACTIVE"; // shown again if the question for DELETED is answered with no
  let lastCategory = ""; // the same for the question about an own size guide

  // Save is off only after "No answer from the server": that message stays, it is the only explanation
  function markChanged() {
    hasChanges = true;
    if (!saveButton.disabled) hideBanner();
  }

  // These may end without a change (a question answered with no, a refused photo), so they call markChanged themselves
  const MARKS_ITSELF = "#status, #category, .size-guide-choice, .picker, .photo-input";
  function onInput(e) {
    if (!e.target.matches(MARKS_ITSELF)) markChanged();
  }

  const sizeGuide = createProductSizeGuide(markChanged);

  // 1. Fill the page from ProductState
  function showColors() {
    renderColors(category.value, markChanged);
  }

  function showNewCollab() {
    const isNew = collab.value === NEW_COLLAB;
    byId("new-collab").classList.toggle("hidden", !isNew);
    byId("new-collab").classList.toggle("flex", isNew);
  }

  function showProduct() {
    const read = ProductState.field;
    byId("name").value = read("Name") ?? "";
    byId("price").value = read("Price") ?? "";
    byId("discount").value = read("Discount") ?? 0;
    byId("description").value = read("Description") ?? "";
    category.value = lastCategory = read("Category") ?? "";
    byId("gender").value = read("Gender") ?? ProductState.defaultGender;
    status.value = lastStatus = read("Status") ?? "ACTIVE";
    if (ProductState.getId()) byId("product-title").textContent = read("Name");
    showColors();
    sizeGuide.load();
    hasChanges = false;
  }

  // A collab that was just created isn't in the list yet
  function showCollab(collabId = "") {
    const isKnown = Array.from(collab.options).some(({ value }) => value === collabId);
    if (!isKnown) collab.add(new Option(byId("newCollabName").value.trim(), collabId));
    collab.value = collabId;
    byId("newCollabName").value = "";
    showNewCollab();
  }

  // 2. The fields for the backend, which checks them. An empty number is null, never 0
  function readNumber(id) {
    const text = byId(id).value.trim();
    return text === "" ? null : Number(text);
  }

  function readFields() {
    const isNew = collab.value === NEW_COLLAB;
    return {
      name: byId("name").value,
      price: readNumber("price"),
      discount: readNumber("discount"),
      category: category.value,
      gender: byId("gender").value,
      description: byId("description").value,
      status: status.value,
      sizeGuide: sizeGuide.read(),
      ...(isNew ? { newCollabName: byId("newCollabName").value } : { collabId: collab.value || null }),
    };
  }

  // 3. Save. The fields and the button are off meanwhile, so two clicks can't add the stock twice
  function setSaving(isSaving) {
    fieldset.disabled = isSaving;
    saveButton.disabled = isSaving;
    saveButton.textContent = isSaving ? "Saving…" : "Save";
  }

  function showSaved(product, isStockChanged) {
    hasChanges = false;
    if (!ProductState.getId()) {
      const params = new URLSearchParams(window.location.search); // keeps "back", the list the admin came from
      params.set(CREATED, "1");
      window.location.replace(`/admin/product/${ProductState.type}/${product._id}?${params}`);
      return;
    }
    ProductState.load(product);
    showCollab(ProductState.collabId());
    showProduct();
    setSaving(false);
    showBanner(isStockChanged ? "Saved. The stock shows the new numbers." : "Saved.", false);
  }

  // Without an answer it may be saved or not: the button stays off, or a second click could add the stock twice
  function showSaveError(err) {
    console.error(err);
    setSaving(false);
    sizeGuide.showWrong(err.sizeGuideField);
    if (!err.noAnswer) {
      showBanner(err.message || "Something went wrong. Please try again.", true, { stays: true });
      return;
    }
    saveButton.disabled = true;
    const next = ProductState.getId()
      ? "Reload this page and check the stock before you save again."
      : "Open the list and check if the product is there before you save again.";
    showBanner(`No answer from the server, so maybe it was saved. ${next}`, true, { stays: true });
  }

  async function onSave(e) {
    e.preventDefault();
    if (saveButton.disabled) return;
    if (!hasChanges) {
      showBanner("Nothing to save.", false);
      return;
    }
    if (collab.value === NEW_COLLAB && !byId("newCollabName").value.trim()) {
      showBanner("Please enter the name of the new collab.", true, { stays: true });
      return;
    }

    const formData = ProductState.toFormData(readFields());
    const isStockChanged = ProductState.hasStockChange();
    const id = ProductState.getId();
    setSaving(true);
    try {
      const url = `/admin/product/${ProductState.type}${id ? `/${id}` : ""}`;
      showSaved((await postForm(url, formData)).data, isStockChanged);
    } catch (err) {
      showSaveError(err);
    }
  }

  // 4. Changes that may ask first
  function onStatusChange() {
    if (status.value === "DELETED" && !confirmProductRemoval(byId("name").value.trim())) {
      status.value = lastStatus;
      return;
    }
    lastStatus = status.value;
    markChanged();
  }

  // Another category has other sizes. An own size guide asks first if it would lose numbers
  function onCategoryChange() {
    if (!sizeGuide.confirmCategory()) {
      category.value = lastCategory;
      return;
    }
    lastCategory = category.value;
    markChanged();
    showColors();
    sizeGuide.onCategoryChanged();
  }

  // 5. The message after a new product; the mark leaves the URL, so a reload doesn't show it again
  function showCreated() {
    const params = new URLSearchParams(window.location.search);
    if (!params.has(CREATED)) return;
    params.delete(CREATED);
    const query = params.toString();
    history.replaceState(null, "", window.location.pathname + (query && `?${query}`));
    showBanner("The product was created.", false);
  }

  form.addEventListener("submit", onSave);
  form.addEventListener("input", onInput);
  status.addEventListener("change", onStatusChange);
  collab.addEventListener("change", showNewCollab);
  category.addEventListener("change", onCategoryChange);
  window.addEventListener("beforeunload", (e) => {
    if (hasChanges) e.preventDefault();
  });

  showCollab(ProductState.collabId());
  showProduct();
  setSaving(false); // the form is off in the HTML until here
  showCreated();
});
