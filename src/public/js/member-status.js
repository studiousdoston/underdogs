// Shared by the Users list and the customer page. Needs request.js
function postMemberStatus(memberId, memberStatus) {
  return postJson("/admin/user/edit", { _id: memberId, memberStatus });
}

function confirmMemberStatus(name, memberStatus) {
  return confirm(
    memberStatus === "BLOCK"
      ? `Block "${name}"? They are logged out and can't log in anymore.`
      : `Unblock "${name}"? They can log in again.`,
  );
}
