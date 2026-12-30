// Block / Unblock button of the customer page. Needs member-status.js
document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById("member-status-button");

  // 1. Question for confirm()
  function confirmText(memberStatus) {
    return memberStatus === "BLOCK"
      ? "Block this customer? They are logged out and can't log in anymore."
      : "Unblock this customer? They can log in again.";
  }

  // 2. Confirm, save, then reload so the status and the button are fresh
  async function onStatusClick() {
    const { id, newStatus } = button.dataset;
    if (!confirm(confirmText(newStatus))) return;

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
