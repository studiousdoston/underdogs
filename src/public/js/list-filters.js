// Search, filters and sort above an admin list (includes/list-filters.ejs). The address decides what the page shows
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("list-filters");
  const defaultSort = document.getElementById("sort")?.dataset.default; // not every list has a sort;

  // 1. Open the list with the chosen values, without empty ones. There is no page in it, so it starts at page 1
  function openList() {
    const params = new URLSearchParams();
    new FormData(form).forEach((value, name) => {
      const text = value.trim();
      if (text && !(name === "sort" && text === defaultSort)) params.set(name, text);
    });
    const query = params.toString();
    window.location.assign(window.location.pathname + (query && `?${query}`));
  }

  // 2. A dropdown works at once, the search with Enter or its button
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    openList();
  });
  form.querySelectorAll("select").forEach((select) => select.addEventListener("change", openList));

  // 3. The back button can bring the page back as it was left, with the new choice in the dropdown
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) form.reset();
  });
});
