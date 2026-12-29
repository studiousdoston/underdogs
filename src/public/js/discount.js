// Shared discount helpers for the clothes and accessories admin pages.
// Load before clothes.js / accessories.js.
window.AdminDiscount = (function () {
  // A whole number from 0 to 90 (same rule as the schema)
  function isValidDiscount(raw) {
    const value = Number(raw);
    return (
      raw.trim() !== "" && Number.isInteger(value) && value >= 0 && value <= 90
    );
  }

  // Mirrors getDiscountedPrice/roundPrice on the server
  function discountedPrice(price, discount) {
    const value = (price * (100 - discount)) / 100;
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  // Updates the discounted price shown under the price in the input's row
  function renderDiscountedPrice(input, discount) {
    const cell = input.closest("tr").querySelector(".discounted-price");
    const price = discountedPrice(Number(input.dataset.price), discount);
    cell.textContent = "$" + price.toFixed(2);
    cell.classList.toggle("hidden", discount === 0);
  }

  // After a successful save: remember the value and refresh the row
  function applySavedDiscount(input, discount) {
    input.dataset.prev = String(discount);
    input.value = String(discount);
    renderDiscountedPrice(input, discount);
  }

  return { isValidDiscount, applySavedDiscount };
})();
