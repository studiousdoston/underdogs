document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("shipping-form");
  const feeInput = document.getElementById("shippingFee");
  const feeAbroadInput = document.getElementById("shippingFeeAbroad");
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

  // 2. Example sentences for the current amounts
  function describeKorea(fee, from) {
    if (fee === 0 || from === 0) return "In Korea, every order ships free.";
    const feeText = `$${fee.toFixed(2)}`;
    const fromText = `$${from.toFixed(2)}`;
    return `In Korea, orders under ${fromText} pay ${feeText} shipping. Orders of ${fromText} or more ship free.`;
  }

  function describeAbroad(feeAbroad) {
    if (feeAbroad === 0) return "Abroad, every order ships free.";
    return `Abroad, every order pays $${feeAbroad.toFixed(2)} shipping.`;
  }

  // 3. Live example under the inputs
  function renderExample() {
    const fee = readAmount(feeInput);
    const feeAbroad = readAmount(feeAbroadInput);
    const from = readAmount(fromInput);
    example.textContent =
      fee === null || feeAbroad === null || from === null
        ? "Enter all three amounts (0 or more) to see an example."
        : `${describeKorea(fee, from)} ${describeAbroad(feeAbroad)}`;
  }

  // 4. POST the settings; returns the saved (rounded) values
  async function saveSettings(amounts) {
    const response = await fetch("/admin/settings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(amounts),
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
    feeAbroadInput.value = saved.shippingFeeAbroad.toFixed(2);
    fromInput.value = saved.freeShippingFrom.toFixed(2);
    renderExample();
  }

  // 6. Submit: validate, save, show result
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const shippingFee = readAmount(feeInput);
    const shippingFeeAbroad = readAmount(feeAbroadInput);
    const freeShippingFrom = readAmount(fromInput);

    if (
      shippingFee === null ||
      shippingFeeAbroad === null ||
      freeShippingFrom === null
    ) {
      showBanner("All amounts must be numbers, 0 or more.", ERROR_CSS);
      return;
    }

    try {
      applySaved(
        await saveSettings({ shippingFee, shippingFeeAbroad, freeShippingFrom }),
      );
      showBanner("Settings saved!", SUCCESS_CSS);
    } catch (err) {
      console.error(err);
      showBanner(err.message || "Something went wrong saving settings.", ERROR_CSS);
    }
  });

  feeInput.addEventListener("input", renderExample);
  feeAbroadInput.addEventListener("input", renderExample);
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
