// The page "Size guides": create, save and delete the table of one category and "for"
document.addEventListener("DOMContentLoaded", () => {
  const byId = (id) => document.getElementById(id);
  const { place, label, sizes, maxMeasurements, guide } = JSON.parse(byId("size-guide-data").textContent);
  const URL_START = "/admin/size-guide";
  const form = byId("size-guide-form");
  const saveButton = byId("save-button");

  let savedId = guide?._id ?? null; // null: this table isn't in the database
  let hasChanges = false;

  const editor = createSizeGuideEditor(byId("size-guide-editor"), {
    maxMeasurements,
    onEdit: () => {
      hasChanges = true;
      hideBanner();
    },
  });

  // 1. What is visible: the editor, or "No table yet"
  function showEditor(isOpen) {
    form.classList.toggle("hidden", !isOpen);
    byId("no-table").classList.toggle("hidden", isOpen);
    byId("no-table").classList.toggle("flex", !isOpen);
    byId("delete-table").classList.toggle("hidden", !savedId);
  }

  function openTable(table) {
    editor.load(table, sizes);
    hasChanges = false;
    showEditor(true);
  }

  // The number on the left and the mark at "for", after a table was created or deleted
  function showTableCount(change) {
    const count = document.querySelector('[aria-current="page"] .table-count');
    count.textContent = Number(count.textContent) + change;
    document.querySelector('[aria-current="page"] .table-mark').classList.toggle("hidden", change < 0);
  }

  // 2. One request; the form is off meanwhile
  async function send(url, body, onDone) {
    byId("size-guide-fields").disabled = true;
    try {
      onDone((await postJson(url, body)).data);
    } catch (err) {
      console.error(err);
      showBanner(err.message || "Something went wrong. Please try again.", true, { stays: true });
      editor.showWrong(err.sizeGuideField);
    } finally {
      byId("size-guide-fields").disabled = false;
    }
  }

  function onCreated(saved) {
    savedId = saved._id;
    openTable(saved);
    showTableCount(1);
    showBanner("The table was created.", false);
  }

  function onUpdated(saved) {
    openTable(saved);
    showBanner("Saved.", false);
  }

  function onDeleted() {
    savedId = null;
    hasChanges = false;
    showEditor(false);
    showTableCount(-1);
    showBanner("The table was deleted.", false);
  }

  // 3. Buttons
  function onSave(e) {
    e.preventDefault();
    if (savedId && !hasChanges) {
      showBanner("Nothing to save.", false);
      return;
    }
    const table = editor.read();
    if (savedId) send(`${URL_START}/${savedId}`, table, onUpdated);
    else send(URL_START, { type: place.type, category: place.category, for: place.gender, ...table }, onCreated);
  }

  function onDelete() {
    const what = `the table for ${label}${editor.withNumbers()}`;
    const note = "Customers then don't see a size guide for these products.";
    if (confirmRemoval(what, { note })) send(`${URL_START}/${savedId}/delete`, {}, onDeleted);
  }

  form.addEventListener("submit", onSave);
  byId("create-table").addEventListener("click", () => openTable(null));
  byId("delete-table").addEventListener("click", onDelete);
  window.addEventListener("beforeunload", (e) => {
    if (hasChanges) e.preventDefault();
  });

  if (guide) openTable(guide);
  else showEditor(false);
});
