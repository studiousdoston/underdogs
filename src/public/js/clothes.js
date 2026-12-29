document.addEventListener("DOMContentLoaded", function () {
  // ============================================================
  // SHARED BANNER HELPER
  // ============================================================
  function showBanner(message, isError) {
    const banner = document.getElementById("status-banner");
    banner.textContent = message;
    banner.classList.remove(
      "hidden",
      "bg-green-500/10",
      "border-green-500/30",
      "text-green-400",
      "bg-red-500/10",
      "border-red-500/30",
      "text-red-400",
    );
    banner.classList.add("border");
    banner.classList.add(isError ? "bg-red-500/10" : "bg-green-500/10");
    banner.classList.add(isError ? "border-red-500/30" : "border-green-500/30");
    banner.classList.add(isError ? "text-red-400" : "text-green-400");
    setTimeout(function () {
      banner.classList.add("hidden");
    }, 2500);
  }

  // ============================================================
  // TOGGLE ADD-CLOTH SECTION
  // ============================================================
  const toggleBtn = document.getElementById("toggle-add-cloth");
  const addSection = document.getElementById("add-cloth-section");
  const cancelBtn = document.getElementById("cancel-add-cloth");

  function openAddSection() {
    addSection.classList.remove("hidden");
    toggleBtn.textContent = "Cancel";
    addSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function closeAddSection() {
    addSection.classList.add("hidden");
    toggleBtn.textContent = "+ New Cloth";
  }

  toggleBtn.addEventListener("click", function () {
    if (addSection.classList.contains("hidden")) {
      openAddSection();
    } else {
      closeAddSection();
    }
  });
  cancelBtn.addEventListener("click", closeAddSection);

  // ============================================================
  // INLINE STATUS UPDATE (unchanged pattern from users.ejs)
  // ============================================================
  document.querySelectorAll(".status-select").forEach(function (select) {
    select.addEventListener("change", function () {
      const newStatus = select.value;
      const prevStatus = select.dataset.prev;
      const clothId = select.dataset.id;

      if (newStatus === "DELETED") {
        const confirmed = confirm(
          "Mark this cloth as DELETED? It will be hidden from the storefront.",
        );
        if (!confirmed) {
          select.value = prevStatus;
          return;
        }
      }

      fetch("/admin/cloth/" + clothId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clothStatus: newStatus }),
      })
        .then(function (res) {
          if (!res.ok) throw new Error("Update failed");
          return res.json();
        })
        .then(function () {
          select.dataset.prev = newStatus;
          showBanner("Status updated to " + newStatus + ".", false);
        })
        .catch(function (err) {
          console.log("Error updating cloth status: ", err);
          select.value = prevStatus;
          showBanner("Failed to update status. Try again.", true);
        });
    });
  });

  // ============================================================
  // INLINE DISCOUNT UPDATE (same pattern as the status select)
  // ============================================================
  // Shared validation + row update live in /js/discount.js (AdminDiscount)
  function saveClothDiscount(clothId, discount) {
    return fetch("/admin/cloth/" + clothId, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clothDiscount: discount }),
    }).then(function (res) {
      if (!res.ok) throw new Error("Update failed");
      return res.json();
    });
  }

  document.querySelectorAll(".discount-input").forEach(function (input) {
    input.addEventListener("change", function () {
      const prevDiscount = input.dataset.prev;

      if (!AdminDiscount.isValidDiscount(input.value)) {
        input.value = prevDiscount;
        showBanner("Discount must be a whole number from 0 to 90.", true);
        return;
      }
      const newDiscount = Number(input.value);

      saveClothDiscount(input.dataset.id, newDiscount)
        .then(function () {
          AdminDiscount.applySavedDiscount(input, newDiscount);
          showBanner("Discount updated to " + newDiscount + "%.", false);
        })
        .catch(function (err) {
          console.log("Error updating cloth discount: ", err);
          input.value = prevDiscount;
          showBanner("Failed to update discount. Try again.", true);
        });
    });
  });

  // ============================================================
  // IMAGE UPLOAD: dropzone + removable previews
  // ============================================================
  // WHY selectedFiles is a plain array, not the native FileList: FileList
  // is read-only, so there's no built-in way to remove one file from it.
  // We keep our own array as the source of truth, then rebuild the real
  // <input>'s .files via DataTransfer every time it changes.
  let selectedFiles = [];

  const dropzone = document.getElementById("image-dropzone");
  const fileInput = document.getElementById("clothImages");
  const previewList = document.getElementById("image-preview-list");
  const countHint = document.getElementById("image-count-hint");

  function syncFileInput() {
    const dt = new DataTransfer();
    selectedFiles.forEach(function (file) {
      dt.items.add(file);
    });
    fileInput.files = dt.files;
  }

  function renderPreviews() {
    previewList.innerHTML = "";
    selectedFiles.forEach(function (file, index) {
      const url = URL.createObjectURL(file);
      const row = document.createElement("div");
      row.className =
        "flex items-center gap-3 p-2 rounded-lg bg-[#17171b]/60 border";
      row.style.borderColor = "var(--border-glass)";
      row.innerHTML =
        '<img src="' +
        url +
        '" class="w-10 h-10 object-cover rounded-md" />' +
        '<span class="flex-1 text-xs text-white truncate">' +
        file.name +
        "</span>" +
        '<button type="button" data-index="' +
        index +
        '" class="remove-image-btn text-[var(--text-muted)] hover:text-red-400 text-xs">✕</button>';
      previewList.appendChild(row);
    });

    countHint.textContent =
      selectedFiles.length +
      " image" +
      (selectedFiles.length === 1 ? "" : "s") +
      " selected.";
    countHint.classList.toggle("text-red-400", selectedFiles.length > 5);

    syncFileInput();
  }

  function addFiles(fileList) {
    const incoming = Array.from(fileList).filter(function (f) {
      return f.type.startsWith("image/");
    });
    // WHY slice(0, 5): matches the server's .array("clothImages", 5) cap —
    // no point letting the admin stage more than the server will accept.
    selectedFiles = selectedFiles.concat(incoming).slice(0, 5);
    renderPreviews();
  }

  dropzone.addEventListener("click", function () {
    fileInput.click();
  });

  fileInput.addEventListener("change", function () {
    addFiles(fileInput.files);
  });

  dropzone.addEventListener("dragover", function (e) {
    e.preventDefault();
    dropzone.style.borderColor = "var(--accent)";
  });
  dropzone.addEventListener("dragleave", function () {
    dropzone.style.borderColor = "var(--border-glass)";
  });
  dropzone.addEventListener("drop", function (e) {
    e.preventDefault();
    dropzone.style.borderColor = "var(--border-glass)";
    addFiles(e.dataTransfer.files);
  });

  previewList.addEventListener("click", function (e) {
    if (e.target.classList.contains("remove-image-btn")) {
      const index = Number(e.target.dataset.index);
      selectedFiles.splice(index, 1);
      renderPreviews();
    }
  });

  // ============================================================
  // DYNAMIC VARIANT (size/stock) ROWS
  // ============================================================
  document
    .getElementById("add-variant-row")
    .addEventListener("click", function () {
      const row = document.createElement("div");
      row.className = "flex gap-2 variant-row";
      row.innerHTML =
        '<select class="variant-size w-32 px-3 py-3 rounded-lg bg-[#17171b]/80 border border-[var(--border-glass)] text-white text-sm focus:outline-none focus:border-[var(--accent)]">' +
        '<option value="ONE_SIZE">ONE_SIZE</option><option value="S">S</option><option value="M">M</option><option value="L">L</option><option value="XL">XL</option><option value="XXL">XXL</option>' +
        "</select>" +
        '<input type="number" class="variant-stock flex-1 px-4 py-3 rounded-lg bg-[#17171b]/80 border border-[var(--border-glass)] text-white placeholder-gray-500 focus:outline-none focus:border-[var(--accent)] text-sm" min="0" placeholder="Stock" required />' +
        '<button type="button" class="remove-variant-row px-3 rounded-lg bg-white/5 text-[var(--text-muted)] hover:text-red-400 text-xs">✕</button>';
      document.getElementById("variant-rows").appendChild(row);
    });
  document
    .getElementById("variant-rows")
    .addEventListener("click", function (e) {
      if (e.target.classList.contains("remove-variant-row")) {
        e.target.closest("div.variant-row").remove();
      }
    });

  // ============================================================
  // COLLAB: resolve typed name to an existing _id, or create a new one
  // ============================================================
  // ASSUMPTION FLAGGED: this expects POST /admin/collab/create to exist,
  // accept JSON { collabName }, and return a document containing _id
  // (either as { _id, ... } directly or nested under { data: { _id, ... } }).
  // Verify this against whatever collabController.createNewCollab actually
  // does once it's built, and adjust the response-shape handling below.
  async function resolveCollabId() {
    const input = document.getElementById("collabInput");
    const typedName = input.value.trim();
    if (!typedName) return "";

    const options = document.querySelectorAll("#collab-options option");
    const match = Array.from(options).find(function (opt) {
      return opt.value.toLowerCase() === typedName.toLowerCase();
    });
    if (match) return match.dataset.id;

    const res = await fetch("/admin/collab/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collabName: typedName }),
    });
    if (!res.ok) throw new Error("Failed to create new collab");
    const body = await res.json();
    return body._id || (body.data && body.data._id);
  }

  // ============================================================
  // SUBMIT: resolve collab async, fill hidden fields, then real submit
  // ============================================================
  // WHY not e.preventDefault() permanently: this form must end as a real
  // native multipart submission so the browser attaches actual file
  // bytes from `selectedFiles` (via the synced <input type="file">).
  // We only pause the submit long enough to await resolveCollabId(),
  // then call form.submit() directly — which does NOT re-trigger this
  // same "submit" event listener, avoiding an infinite loop.
  const form = document.getElementById("add-cloth-form");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();

    const sizes = Array.from(document.querySelectorAll(".variant-size")).map(
      function (s) {
        return s.value;
      },
    );
    const stocks = Array.from(document.querySelectorAll(".variant-stock")).map(
      function (s) {
        return Number(s.value);
      },
    );

    if (sizes.length === 0) {
      showBanner("Add at least one size/stock row.", true);
      return;
    }
    if (selectedFiles.length === 0) {
      showBanner("Add at least one image.", true);
      return;
    }

    const variants = sizes.map(function (size, i) {
      return { size: size, stock: stocks[i] };
    });
    document.getElementById("clothVariants-hidden").value =
      JSON.stringify(variants);

    try {
      const collabId = await resolveCollabId();
      document.getElementById("collabId-hidden").value = collabId;
      form.submit(); // real native multipart POST — files included
    } catch (err) {
      console.log("Error resolving collab: ", err);
      showBanner("Failed to save collab. Try again.", true);
    }
  });
});
