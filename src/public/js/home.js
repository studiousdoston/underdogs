// The chart and the bars of the admin home, for the chosen time.
// Needs request.js, template.js and sales-chart.js
document.addEventListener("DOMContentLoaded", () => {
  const timeButtons = Array.from(document.querySelectorAll(".time-button"));

  // 1. A part of the page that loads alone: it has a .part-message and a .part-body.
  // The old numbers are hidden at once, and only the answer to the last click is shown
  function createPart(id, url, show) {
    const section = document.getElementById(id);
    const message = section.querySelector(".part-message");
    const body = section.querySelector(".part-body");
    let lastRequest = 0;

    function setMessage(text, isError = false) {
      message.textContent = text;
      message.classList.toggle("text-[var(--error)]", isError);
      message.classList.toggle("text-[var(--text-soft)]", !isError);
      message.hidden = !text;
      body.classList.toggle("invisible", Boolean(text)); // keeps its height, so the page doesn't jump
    }

    return async function load(time) {
      const request = ++lastRequest;
      const isOld = () => request !== lastRequest;
      setMessage("Loading...");
      try {
        const { data } = await getJson(`${url}?time=${time.value}`);
        if (isOld()) return;
        show(data, time);
        setMessage("");
      } catch (err) {
        if (isOld()) return;
        console.error(err);
        setMessage(err.message || "This part can't be loaded. Please try again.", true);
      }
    };
  }

  // 2. Total, number of orders and the line
  function showSales({ amountText, orders, points }, time) {
    document.getElementById("sales-amount").textContent = amountText;
    document.getElementById("sales-orders").textContent = orders === 1 ? "1 order" : `${orders} orders`;
    document.getElementById("sales-empty").hidden = orders > 0;
    document
      .getElementById("sales-chart")
      .setAttribute("aria-label", `Line chart of the sales, last ${time.name}: ${amountText} in total`);
    SalesChart.show(points);
  }

  // 3. One bar; the longest one is the highest amount
  function toBar({ name, url, amount, amountText }, highest) {
    const row = copyTemplate("bar-template");
    const nameBox = row.querySelector(url ? ".bar-link" : ".bar-name");
    nameBox.textContent = name;
    nameBox.hidden = false;
    if (url) nameBox.href = url;
    row.querySelector(".bar-amount").textContent = amountText;
    row.querySelector(".bar-fill").style.width = `${highest ? (amount / highest) * 100 : 0}%`;
    return row;
  }

  function showBars(id, bars) {
    const highest = Math.max(0, ...bars.map(({ amount }) => amount));
    const list = document.getElementById(id);
    list.replaceChildren(...bars.map((bar) => toBar(bar, highest)));
    list.nextElementSibling.hidden = bars.length > 0; // the text for an empty list
  }

  function showProducts({ best, categories }, time) {
    document.getElementById("products-time").textContent = `Last ${time.name}, without shipping`;
    showBars("best-products", best);
    showBars("sales-by-category", categories);
  }

  // 4. Another time: both parts load again, each on its own
  const parts = [
    createPart("sales-part", "/admin/home/sales", showSales),
    createPart("products-part", "/admin/home/products", showProducts),
  ];

  function chooseTime(chosen) {
    timeButtons.forEach((button) => {
      const isChosen = button === chosen;
      button.setAttribute("aria-pressed", String(isChosen));
      button.classList.toggle("btn-main", isChosen);
      button.classList.toggle("btn-soft", !isChosen);
    });
    const time = { value: chosen.value, name: chosen.textContent.trim() };
    parts.forEach((load) => load(time));
  }

  timeButtons.forEach((button) => button.addEventListener("click", () => chooseTime(button)));
  chooseTime(timeButtons[0]);
});
