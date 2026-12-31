document.addEventListener("DOMContentLoaded", () => {
  // 1. Form Toggle Logic
  const toggleBtn = document.getElementById("toggle-add-collab");
  const cancelBtn = document.getElementById("cancel-add-collab");
  const addSection = document.getElementById("add-collab-section");

  if (toggleBtn && addSection) {
    toggleBtn.addEventListener("click", () => {
      addSection.classList.toggle("hidden");
      if (!addSection.classList.contains("hidden")) {
        addSection.scrollIntoView({ behavior: "smooth" });
      }
    });
  }

  if (cancelBtn && addSection) {
    cancelBtn.addEventListener("click", () => {
      addSection.classList.add("hidden");
    });
  }

  // 2. Auto-slugify Collab Name
  const nameInput = document.getElementById("collabName");
  const slugInput = document.getElementById("collabSlug");
  let userManuallyEditedSlug = false;

  if (slugInput) {
    slugInput.addEventListener("input", () => {
      userManuallyEditedSlug = slugInput.value.trim() !== "";
    });
  }

  if (nameInput && slugInput) {
    nameInput.addEventListener("input", (e) => {
      if (!userManuallyEditedSlug) {
        const slug = e.target.value
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9\s-]/g, "") // Remove non-alphanumeric chars except spaces and hyphens
          .replace(/\s+/g, "-") // Replace spaces with -
          .replace(/-+/g, "-"); // Collapse consecutive hyphens

        slugInput.value = slug;
      }
    });
  }

  // 3. Status Select Change Handler (AJAX)
  const statusSelects = document.querySelectorAll(".status-select");

  statusSelects.forEach((select) => {
    select.addEventListener("change", async () => {
      const collabId = select.getAttribute("data-id");
      const isActiveValue = select.value === "true";
      const prevValue = select.getAttribute("data-prev");

      try {
        await postJson(`/admin/collab/${collabId}`, { isActive: isActiveValue });
        select.setAttribute("data-prev", String(isActiveValue));
        showBanner("Collab status updated successfully!", false);
      } catch (err) {
        console.error(err);
        select.value = prevValue; // Revert select to original value
        showBanner(err.message || "Something went wrong updating status.", true);
      }
    });
  });
});
