// Shared by the Users list and the customer page. Needs request.js
function postMemberStatus(memberId, memberStatus) {
  return postJson("/admin/user/edit", { _id: memberId, memberStatus });
}
