// The status dropdowns in the rows of a list (.status-select). Needs request.js and banner.js
// ask(select): false if the admin answers no. save(select): the request. After a no or an error the old status is back
function setUpStatusSelects({ ask, save }) {
  async function onStatusChange(select) {
    const { prev } = select.dataset;
    if (!ask(select)) {
      select.value = prev;
      return;
    }

    select.disabled = true;
    try {
      await save(select);
      select.dataset.prev = select.value;
      showBanner(`${select.dataset.name} is now ${select.selectedOptions[0].text.toLowerCase()}.`, false);
    } catch (err) {
      console.error(err);
      select.value = prev;
      showBanner(err.message || "Failed to update status. Try again.", true);
    }
    select.disabled = false;
  }

  document.querySelectorAll(".status-select").forEach((select) => {
    select.addEventListener("change", () => onStatusChange(select));
  });
}
