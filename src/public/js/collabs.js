// Collabs list: the form for a new collab and the status dropdowns. Needs status-select.js
document.addEventListener("DOMContentLoaded", () => {
  const section = document.getElementById("add-collab-section");
  const form = document.getElementById("add-collab-form");
  const toggleButton = document.getElementById("toggle-add-collab");
  const cancelButton = document.getElementById("cancel-add-collab");
  const submitButton = form.querySelector("[type=submit]");
  const { collabName, collabSlug, collabDesc, isActive } = form.elements;
  let isOwnSlug = false;

  // 1. Open and close the form. Cancel also empties it, the button above keeps the text
  function showForm(isOpen) {
    hideBanner();
    section.classList.toggle("hidden", !isOpen);
    toggleButton.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) collabName.focus();
  }
  toggleButton.addEventListener("click", () => showForm(section.classList.contains("hidden")));
  cancelButton.addEventListener("click", () => {
    form.reset();
    isOwnSlug = false;
    showForm(false);
  });
  form.addEventListener("input", hideBanner);

  // 2. The slug follows the name until the admin writes an own one. Same rule as collabSlug.ts
  function toSlug(name) {
    return name
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/(^-|-$)+/g, "");
  }
  collabSlug.addEventListener("input", () => {
    isOwnSlug = collabSlug.value.trim() !== "";
  });
  collabName.addEventListener("input", () => {
    if (!isOwnSlug) collabSlug.value = toSlug(collabName.value);
  });

  // 3. The buttons are off while creating, so an error can't appear after the form was closed
  function setCreating(isCreating) {
    [submitButton, cancelButton, toggleButton].forEach((button) => (button.disabled = isCreating));
  }

  // 4. Create. After an error everything that was typed stays; a new collab is the first one in the list
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await postJson("/admin/collab/create", {
        collabName: collabName.value,
        collabSlug: collabSlug.value,
        collabDesc: collabDesc.value,
        isActive: isActive.value === "ACTIVE",
      });
      window.location.assign("/admin/collab/all?created");
    } catch (err) {
      console.error(err);
      showBanner(err.message || "The collab could not be created. Try again.", true, { stays: true });
      setCreating(false);
    }
  });

  // 5. "?created" is there once, a refresh doesn't show the message again
  if (new URLSearchParams(window.location.search).has("created")) {
    history.replaceState(null, "", window.location.pathname);
    showBanner("The collab was created.", false);
  }

  // 6. Status
  setUpStatusSelects({
    ask: ({ value, dataset }) =>
      value !== "INACTIVE" ||
      confirmRemoval(`the collab "${dataset.name}" from the shop`, {
        note: "Customers no longer see it in the collections and can't open its page. Its products stay on sale.",
      }),
    save: ({ value, dataset }) => postJson(`/admin/collab/${dataset.id}`, { isActive: value === "ACTIVE" }),
  });
});
