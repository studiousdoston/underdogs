// The line chart of the admin home. Chart.js draws it, with the colors of style.css. Needs load-script.js
const SalesChart = (() => {
  const CHART_JS = "https://cdn.jsdelivr.net/npm/chart.js@4.5.1/dist/chart.umd.min.js";
  const CHART_JS_HASH = "sha384-jb8JQMbMoBUzgWatfe6COACi2ljcDdZQ2OxczGA3bGNeWe+6DChMTBJemed7ZnvJ"; // of this version
  const EMPTY_SHOP_TOP = 10; // $, so a line of zeros has a normal scale

  const canvas = document.getElementById("sales-chart");
  let chart = null;
  let points = null; // what is shown; null until the first answer

  // 1. A new version needs a new hash. Loaded once, when the page opens
  const ready = loadScript(CHART_JS, { integrity: CHART_JS_HASH, crossOrigin: "anonymous" });

  // 2. The value of a variable in style.css, for the theme of this moment
  function color(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // 3. The line with a point for each day or month
  function toData() {
    const accent = color("--accent");
    return {
      labels: points.map(({ label }) => label),
      datasets: [
        {
          data: points.map(({ amount }) => amount),
          borderColor: accent,
          backgroundColor: accent,
          borderWidth: 2,
          pointRadius: 3,
          pointHoverRadius: 6,
        },
      ],
    };
  }

  // 4. The box with the date and the amount
  function tooltip() {
    return {
      displayColors: false,
      backgroundColor: color("--page"),
      borderColor: color("--text-soft"),
      borderWidth: 1,
      titleColor: color("--text"),
      bodyColor: color("--text"),
      padding: 10,
      callbacks: {
        title: ([{ dataIndex }]) => points[dataIndex].date,
        label: ({ dataIndex }) => points[dataIndex].amountText,
      },
    };
  }

  function scales() {
    const ticks = { color: color("--text-soft"), maxRotation: 0 };
    return {
      x: { ticks: { ...ticks, autoSkipPadding: 16 }, grid: { display: false } },
      y: {
        beginAtZero: true,
        suggestedMax: Math.max(...points.map(({ amount }) => amount)) ? undefined : EMPTY_SHOP_TOP,
        ticks: { ...ticks, maxTicksLimit: 6, callback: (value) => `$${value}` },
        grid: { color: color("--line") },
        border: { display: false },
      },
    };
  }

  // 5. Draw again from nothing, also after a change of the theme
  function draw() {
    chart?.destroy();
    chart = null;
    if (!points || !window.Chart) return;
    chart = new window.Chart(canvas, {
      type: "line",
      data: toData(),
      options: {
        animation: false,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false }, // anywhere above a day, not only on its point
        plugins: { legend: { display: false }, tooltip: tooltip() },
        scales: scales(),
      },
    });
  }

  function show(newPoints) {
    points = newPoints;
    draw();
  }

  document.addEventListener("themechange", draw);
  ready.then(draw).catch((err) => {
    console.log("No chart: ", err);
    document.getElementById("chart-missing").hidden = false;
    canvas.parentElement.hidden = true;
  });

  return { show };
})();
