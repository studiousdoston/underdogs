// The globe behind every page. It is only decoration: its scripts load after the page,
// and if they can't load the page just has no globe
(function () {
  const SCRIPTS = [
    "https://cdnjs.cloudflare.com/ajax/libs/three.js/r121/three.min.js",
    "https://cdn.jsdelivr.net/npm/vanta@latest/dist/vanta.globe.min.js", // needs three.js
  ];
  const COLORS = {
    dark: { color: 0x3b82f6, color2: 0x60a5fa, backgroundColor: 0x17171b },
    light: { color: 0x93b4f5, color2: 0x6b93e8, backgroundColor: 0xf4f5f7 },
  };
  let globe = null;

  // 1. Load one script file
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Can't load " + src));
      document.head.appendChild(script);
    });
  }

  // 2. Draw the globe in the colors of the theme; the old one is removed first
  function drawGlobe() {
    if (globe) globe.destroy();
    globe = window.VANTA.GLOBE({
      el: "#vanta-bg",
      mouseControls: true,
      touchControls: true,
      gyroControls: false,
      minHeight: 200.0,
      minWidth: 200.0,
      scale: 1.0,
      scaleMobile: 0.8,
      size: 0.9,
      ...COLORS[document.documentElement.dataset.theme],
    });
  }

  // 3. Load, draw, and draw again when the theme changes
  async function startGlobe() {
    try {
      for (const src of SCRIPTS) await loadScript(src);
      drawGlobe();
      document.addEventListener("themechange", drawGlobe);
    } catch (err) {
      console.log("No globe: ", err);
    }
  }

  startGlobe();
})();
