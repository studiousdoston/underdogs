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
  const statusBanner = document.getElementById("status-banner");

  statusSelects.forEach((select) => {
    select.addEventListener("change", async () => {
      const collabId = select.getAttribute("data-id");
      const isActiveValue = select.value === "true";
      const prevValue = select.getAttribute("data-prev");

      try {
        const response = await fetch(`/admin/collab/${collabId}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ isActive: isActiveValue }),
        });

        const result = await response.json();

        if (response.ok) {
          select.setAttribute("data-prev", String(isActiveValue));
          showBanner(
            "Collab status updated successfully!",
            "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30",
          );
        } else {
          throw new Error(result.message || "Failed to update status");
        }
      } catch (err) {
        console.error(err);
        select.value = prevValue; // Revert select to original value
        showBanner(
          err.message || "Something went wrong updating status.",
          "bg-red-500/20 text-red-400 border border-red-500/30",
        );
      }
    });
  });

  // 4. Banner Helper
  function showBanner(message, cssClasses) {
    if (!statusBanner) return;
    statusBanner.className = `w-full mb-4 p-3 rounded-lg text-xs text-center font-medium ${cssClasses}`;
    statusBanner.textContent = message;
    statusBanner.classList.remove("hidden");
    setTimeout(() => {
      statusBanner.classList.add("hidden");
    }, 3500);
  }
});
