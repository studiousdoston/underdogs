// Status and discount in the Clothes and Accessories lists. Needs discount.js
document.addEventListener("DOMContentLoaded", () => {
  // "cloth" or "accessory": part of the URL and of the field names
  const type = document.querySelector("main").dataset.productType;

  // 1. Save one field; if it fails, the input shows its old value again
  async function saveField(input, field, value) {
    try {
      await postJson(`/admin/${type}/${input.dataset.id}`, { [type + field]: value });
      return true;
    } catch (err) {
      console.error(err);
      input.value = input.dataset.prev;
      showBanner(err.message || `Failed to update the ${field.toLowerCase()}. Try again.`, true);
      return false;
    }
  }

  // 2. DELETED asks first
  async function onStatusChange(e) {
    const select = e.currentTarget;
    const status = select.value;
    if (status === "DELETED" && !confirmProductRemoval(select.dataset.name)) {
      select.value = select.dataset.prev;
      return;
    }
    if (!(await saveField(select, "Status", status))) return;
    select.dataset.prev = status;
    showBanner(`Status updated to ${status}.`, false);
  }

  // 3. Discount, with the new price in the row
  async function onDiscountChange(e) {
    const input = e.currentTarget;
    if (!AdminDiscount.isValidDiscount(input.value)) {
      input.value = input.dataset.prev;
      showBanner("Discount must be a whole number from 0 to 90.", true);
      return;
    }
    const discount = Number(input.value);
    if (!(await saveField(input, "Discount", discount))) return;
    AdminDiscount.applySavedDiscount(input, discount);
    showBanner(`Discount updated to ${discount}%.`, false);
  }

  document.querySelectorAll(".status-select").forEach((select) => {
    select.addEventListener("change", onStatusChange);
  });
  document.querySelectorAll(".discount-input").forEach((input) => {
    input.addEventListener("change", onDiscountChange);
  });
});
