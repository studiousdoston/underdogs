document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("shipping-form");
  const feeInput = document.getElementById("shippingFee");
  const fromInput = document.getElementById("freeShippingFrom");
  const example = document.getElementById("shipping-example");
  const statusBanner = document.getElementById("status-banner");

  const ERROR_CSS = "bg-red-500/20 text-red-400 border border-red-500/30";
  const SUCCESS_CSS =
    "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30";

  // 1. Read an input as a non-negative number, or null if empty/invalid
  function readAmount(input) {
    const raw = input.value.trim();
    const value = Number(raw);
    if (raw === "" || !Number.isFinite(value) || value < 0) return null;
    return value;
  }

  // 2. Example sentence for the current fee and threshold
  function describeShipping(fee, from) {
    if (fee === 0 || from === 0) return "Every order ships free.";
    const feeText = `$${fee.toFixed(2)}`;
    const fromText = `$${from.toFixed(2)}`;
    return `Orders under ${fromText} pay ${feeText} shipping. Orders of ${fromText} or more ship free.`;
  }

  // 3. Live example under the inputs
  function renderExample() {
    const fee = readAmount(feeInput);
    const from = readAmount(fromInput);
    example.textContent =
      fee === null || from === null
        ? "Enter both amounts (0 or more) to see an example."
        : describeShipping(fee, from);
  }

  // 4. POST the settings; returns the saved (rounded) values
  async function saveSettings(shippingFee, freeShippingFrom) {
    const response = await fetch("/admin/settings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ shippingFee, freeShippingFrom }),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "Failed to save settings");
    }
    return result.data;
  }

  // 5. Show the saved values in the form
  function applySaved(saved) {
    feeInput.value = saved.shippingFee.toFixed(2);
    fromInput.value = saved.freeShippingFrom.toFixed(2);
    renderExample();
  }

  // 6. Submit: validate, save, show result
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fee = readAmount(feeInput);
    const from = readAmount(fromInput);

    if (fee === null || from === null) {
      showBanner("Both amounts must be numbers, 0 or more.", ERROR_CSS);
      return;
    }

    try {
      applySaved(await saveSettings(fee, from));
      showBanner("Settings saved!", SUCCESS_CSS);
    } catch (err) {
      console.error(err);
      showBanner(err.message || "Something went wrong saving settings.", ERROR_CSS);
    }
  });

  feeInput.addEventListener("input", renderExample);
  fromInput.addEventListener("input", renderExample);
  renderExample();

  // 7. Banner Helper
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
