// Loads one script file after the page, so a slow or missing CDN never holds the page up.
// options: properties of the <script>, like integrity
function loadScript(src, options = {}) {
  return new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement("script"), { src, ...options });
    script.onload = resolve;
    script.onerror = () => reject(new Error("Can't load " + src));
    document.head.appendChild(script);
  });
}
