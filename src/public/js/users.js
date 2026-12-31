// Status dropdowns of the Users list. Needs status-select.js and member-status.js
document.addEventListener("DOMContentLoaded", () => {
  setUpStatusSelects({
    ask: ({ value, dataset }) => value !== "BLOCK" || confirmMemberStatus(dataset.name, value),
    save: ({ value, dataset }) => postMemberStatus(dataset.id, value),
  });
});
