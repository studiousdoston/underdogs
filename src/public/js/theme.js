// The "Light mode / Dark mode" button. The saved theme is set in includes/header.ejs, before the page is drawn
document.addEventListener("DOMContentLoaded", () => {
  const page = document.documentElement;

  // 1. Without localStorage the theme still changes, but only for this page
  function saveTheme(theme) {
    try {
      localStorage.setItem("adminTheme", theme);
    } catch (err) {
      console.log("The theme can't be saved: ", err);
    }
  }

  // 2. style.css does the rest; globe.js listens to "themechange"
  function switchTheme() {
    const theme = page.dataset.theme === "light" ? "dark" : "light";
    page.dataset.theme = theme;
    saveTheme(theme);
    document.dispatchEvent(new Event("themechange"));
  }

  document.getElementById("theme-button").addEventListener("click", switchTheme);
});
