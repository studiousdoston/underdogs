document.addEventListener("DOMContentLoaded", () => {
  // 1. Category to Size Mappings based on AccessorySize and AccessoryCategory enums
  const categorySizesMap = {
    SHOES: [
      { value: "240", label: "240 mm" },
      { value: "250", label: "250 mm" },
      { value: "260", label: "260 mm" },
      { value: "270", label: "270 mm" },
      { value: "280", label: "280 mm" },
      { value: "290", label: "290 mm" },
      { value: "300", label: "300 mm" },
    ],
    BOTTLES_SHAKERS: [
      { value: "0.5L", label: "0.5 L" },
      { value: "1L", label: "1.0 L" },
      { value: "1.5L", label: "1.5 L" },
    ],
    BAGS: [{ value: "ONE_SIZE", label: "ONE SIZE" }],
    SOCKS: [
      { value: "S", label: "S" },
      { value: "M", label: "M" },
      { value: "L", label: "L" },
      { value: "ONE_SIZE", label: "ONE SIZE" },
    ],
    UNDERWEAR: [
      { value: "S", label: "S" },
      { value: "M", label: "M" },
      { value: "L", label: "L" },
      { value: "XL", label: "XL" },
    ],
    OTHERS: [
      { value: "ONE_SIZE", label: "ONE SIZE" },
      { value: "S", label: "S" },
      { value: "M", label: "M" },
      { value: "L", label: "L" },
      { value: "XL", label: "XL" },
    ],
  };

  // 2. Toggle Add Form
  const toggleBtn = document.getElementById("toggle-add-accessory");
  const cancelBtn = document.getElementById("cancel-add-accessory");
  const addSection = document.getElementById("add-accessory-section");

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

  // 3. Dynamic Category-to-Size Options
  const categorySelect = document.getElementById("accessoryCategory");

  function updateVariantSizeDropdowns(selectedCategory) {
    const availableSizes = categorySizesMap[selectedCategory] || [
      { value: "ONE_SIZE", label: "ONE SIZE" },
    ];
    const sizeSelects = document.querySelectorAll(".variant-size");

    sizeSelects.forEach((select) => {
      const currentValue = select.value;
      select.innerHTML = "";
      availableSizes.forEach((sizeObj) => {
        const option = document.createElement("option");
        option.value = sizeObj.value;
        option.textContent = sizeObj.label;
        if (sizeObj.value === currentValue) {
          option.selected = true;
        }
        select.appendChild(option);
      });
    });
  }

  if (categorySelect) {
    categorySelect.addEventListener("change", (e) => {
      updateVariantSizeDropdowns(e.target.value);
    });
    // Initialize on load
    updateVariantSizeDropdowns(categorySelect.value);
  }

  // 4. Dynamic Variant Rows Management
  const variantRowsContainer = document.getElementById("variant-rows");
  const addVariantRowBtn = document.getElementById("add-variant-row");

  if (addVariantRowBtn && variantRowsContainer) {
    addVariantRowBtn.addEventListener("click", () => {
      const currentCategory = categorySelect ? categorySelect.value : "OTHERS";
      const availableSizes = categorySizesMap[currentCategory] || [
        { value: "ONE_SIZE", label: "ONE SIZE" },
      ];

      const newRow = document.createElement("div");
      newRow.className = "flex gap-2 variant-row items-center";

      let optionsHtml = "";
      availableSizes.forEach((s) => {
        optionsHtml += `<option value="${s.value}">${s.label}</option>`;
      });

      newRow.innerHTML = `
        <select class="variant-size w-36 px-3 py-3 rounded-lg field text-sm cursor-pointer">
          ${optionsHtml}
        </select>
        <input type="number" class="variant-stock flex-1 px-4 py-3 rounded-lg field text-sm" min="0" placeholder="Stock" required />
        <button type="button" class="remove-variant-row px-3 py-3 rounded-lg bg-[var(--fill)] text-[var(--text-soft)] hover:text-[var(--error)] text-xs transition-colors">✕</button>
      `;
      variantRowsContainer.appendChild(newRow);
    });

    variantRowsContainer.addEventListener("click", (e) => {
      if (e.target.classList.contains("remove-variant-row")) {
        const rows = variantRowsContainer.querySelectorAll(".variant-row");
        if (rows.length > 1) {
          e.target.closest(".variant-row").remove();
        } else {
          alert("At least one size variant is required.");
        }
      }
    });
  }

  // 5. Image Dropzone & Preview Handling
  const dropzone = document.getElementById("image-dropzone");
  const fileInput = document.getElementById("accessoryImages");
  const previewList = document.getElementById("image-preview-list");
  const imageCountHint = document.getElementById("image-count-hint");
  let selectedFiles = [];

  if (dropzone && fileInput) {
    dropzone.addEventListener("click", () => fileInput.click());

    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("border-[var(--accent)]");
    });

    dropzone.addEventListener("dragleave", () => {
      dropzone.classList.remove("border-[var(--accent)]");
    });

    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("border-[var(--accent)]");
      if (e.dataTransfer.files) {
        handleFiles(e.dataTransfer.files);
      }
    });

    fileInput.addEventListener("change", (e) => {
      if (e.target.files) {
        handleFiles(e.target.files);
      }
    });
  }

  function handleFiles(files) {
    for (let i = 0; i < files.length; i++) {
      if (selectedFiles.length >= 5) {
        alert("Maximum 5 images allowed.");
        break;
      }
      selectedFiles.push(files[i]);
    }
    updateImagePreviews();
  }

  function updateImagePreviews() {
    previewList.innerHTML = "";
    selectedFiles.forEach((file, index) => {
      const item = document.createElement("div");
      item.className =
        "flex items-center justify-between bg-[var(--fill)] px-3 py-2 rounded-md text-xs text-[var(--text)]";
      item.innerHTML = `
        <span class="truncate max-w-[200px]">${file.name}</span>
        <button type="button" class="text-[var(--error)] hover:underline font-bold ml-2" data-index="${index}">✕</button>
      `;
      previewList.appendChild(item);
    });

    if (imageCountHint) {
      imageCountHint.textContent = `${selectedFiles.length}/5 images selected`;
    }

    // Re-assign files to input via DataTransfer
    const dataTransfer = new DataTransfer();
    selectedFiles.forEach((f) => dataTransfer.items.add(f));
    fileInput.files = dataTransfer.files;
  }

  if (previewList) {
    previewList.addEventListener("click", (e) => {
      if (e.target.tagName === "BUTTON") {
        const index = parseInt(e.target.getAttribute("data-index"));
        selectedFiles.splice(index, 1);
        updateImagePreviews();
      }
    });
  }

  // 6. Collab Input Datalist Resolver
  const collabInput = document.getElementById("collabInput");
  const collabIdHidden = document.getElementById("collabId-hidden");

  function syncCollabId() {
    if (!collabInput || !collabIdHidden) return;
    const val = collabInput.value.trim().toLowerCase();
    const collabOptions = document.querySelectorAll("#collab-options option");
    let matchedId = "";

    collabOptions.forEach((opt) => {
      if (opt.value.trim().toLowerCase() === val) {
        matchedId = opt.getAttribute("data-id");
      }
    });

    // Sets matched MongoDB _id if option exists, otherwise leaves empty string
    collabIdHidden.value = matchedId;
  }

  if (collabInput) {
    collabInput.addEventListener("input", syncCollabId);
    collabInput.addEventListener("change", syncCollabId);
  }

  // 7. Form Submission Handling
  const form = document.getElementById("add-accessory-form");
  if (form) {
    form.addEventListener("submit", () => {
      // Synchronize Collab ID right before form submission
      syncCollabId();

      // Serialize Variant Rows
      const variantRows = document.querySelectorAll(".variant-row");
      const variantsData = [];

      variantRows.forEach((row) => {
        const size = row.querySelector(".variant-size").value;
        const stock = Number(row.querySelector(".variant-stock").value);
        variantsData.push({ size, stock });
      });

      const hiddenVariantsInput = document.getElementById(
        "accessoryVariants-hidden",
      );
      if (hiddenVariantsInput) {
        hiddenVariantsInput.value = JSON.stringify(variantsData);
      }
    });
  }

  // 8. Status Select Change Handler (AJAX)
  const statusSelects = document.querySelectorAll(".status-select");

  statusSelects.forEach((select) => {
    select.addEventListener("change", async () => {
      const accessoryId = select.getAttribute("data-id");
      const newStatus = select.value;
      const prevStatus = select.getAttribute("data-prev");

      try {
        await postJson(`/admin/accessory/${accessoryId}`, { accessoryStatus: newStatus });
        select.setAttribute("data-prev", newStatus);
        showBanner("Status successfully updated!", false);
      } catch (err) {
        console.error(err);
        select.value = prevStatus; // Revert select
        showBanner(err.message || "Something went wrong updating status.", true);
      }
    });
  });

  // 9. Discount Input Change Handler (AJAX, same pattern as status)
  // Shared validation + row update live in /js/discount.js (AdminDiscount)
  document.querySelectorAll(".discount-input").forEach((input) => {
    input.addEventListener("change", async () => {
      const accessoryId = input.getAttribute("data-id");
      const prevDiscount = input.getAttribute("data-prev");

      if (!AdminDiscount.isValidDiscount(input.value)) {
        input.value = prevDiscount;
        showBanner("Discount must be a whole number from 0 to 90.", true);
        return;
      }
      const newDiscount = Number(input.value);

      try {
        await postJson(`/admin/accessory/${accessoryId}`, { accessoryDiscount: newDiscount });
        AdminDiscount.applySavedDiscount(input, newDiscount);
        showBanner("Discount successfully updated!", false);
      } catch (err) {
        console.error(err);
        input.value = prevDiscount; // Revert input
        showBanner(err.message || "Something went wrong updating discount.", true);
      }
    });
  });
});
