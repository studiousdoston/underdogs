// Block / Unblock button of the customer page. Needs member-status.js
document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById("member-status-button");

  // Confirm, save, then reload so the status and the button are fresh
  async function onStatusClick() {
    const { id, name, newStatus } = button.dataset;
    if (!confirmMemberStatus(name, newStatus)) return;

    button.disabled = true;
    try {
      await postMemberStatus(id, newStatus);
      window.location.reload();
    } catch (err) {
      console.error(err);
      showBanner(err.message || "Failed to update status. Try again.", true);
      button.disabled = false;
    }
  }

  button.addEventListener("click", onStatusClick);
});
