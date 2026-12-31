document.addEventListener("DOMContentLoaded", () => {
  const rows = Array.from(document.querySelectorAll(".order-row"));
  const panels = Array.from(document.querySelectorAll(".order-details"));
  const actionButtons = Array.from(document.querySelectorAll(".order-action"));

  const HASH_PREFIX = "#order-";

  // 1. Order id from the URL hash ("#order-<id>"), or null
  function orderIdFromHash() {
    const hash = window.location.hash;
    return hash.startsWith(HASH_PREFIX) ? hash.slice(HASH_PREFIX.length) : null;
  }

  // 2. The hash's order if it is on this page, else the first order
  function initialOrderId() {
    const fromHash = orderIdFromHash();
    const onPage = rows.some((row) => row.dataset.orderId === fromHash);
    return onPage ? fromHash : rows[0]?.dataset.orderId;
  }

  // 3. Show one order's details, mark its row, and remember it in the hash
  function selectOrder(orderId) {
    rows.forEach((row) => {
      if (row.dataset.orderId === orderId) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    });
    panels.forEach((panel) => {
      panel.classList.toggle("hidden", panel.dataset.orderId !== orderId);
    });
    history.replaceState(null, "", HASH_PREFIX + orderId);
  }

  // 4. Rows work with click, Enter and Space
  function onRowKeydown(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    selectOrder(e.currentTarget.dataset.orderId);
  }

  // 5. Question for confirm(); cancelling can't be undone
  function confirmText(orderStatus) {
    return orderStatus === "CANCELLED"
      ? "Cancel this order? Its items go back to stock. This can't be undone."
      : "Mark this order as delivered?";
  }

  // 6. POST the new status
  function postStatus(orderId, orderStatus) {
    return postJson(`/admin/order/${encodeURIComponent(orderId)}`, { orderStatus });
  }

  // 7. Both buttons are off while a change runs
  function setButtonsDisabled(disabled) {
    actionButtons.forEach((button) => {
      button.disabled = disabled;
    });
  }

  // 8. Confirm, save, then reload so the status and the counts are fresh
  async function onActionClick(e) {
    const { id, status } = e.currentTarget.dataset;
    if (!confirm(confirmText(status))) return;

    setButtonsDisabled(true);
    try {
      await postStatus(id, status);
      window.location.reload();
    } catch (err) {
      console.error(err);
      showBanner(err.message || "Something went wrong updating the order.", true);
      setButtonsDisabled(false);
    }
  }

  rows.forEach((row) => {
    row.addEventListener("click", () => selectOrder(row.dataset.orderId));
    row.addEventListener("keydown", onRowKeydown);
  });
  actionButtons.forEach((button) => button.addEventListener("click", onActionClick));

  const firstOrderId = initialOrderId();
  if (firstOrderId) selectOrder(firstOrderId);
});
