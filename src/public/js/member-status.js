// Shared by the Users list and the customer page: the status request and the banner

const BANNER_COLORS = {
  success: ["bg-green-500/10", "border-green-500/30", "text-green-400"],
  error: ["bg-red-500/10", "border-red-500/30", "text-red-400"],
};

// 1. Save a member's status. verifyAdmin answers with HTML when the session has ended
async function postMemberStatus(memberId, memberStatus) {
  const response = await fetch("/admin/user/edit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ _id: memberId, memberStatus }),
  });

  const isJson = (response.headers.get("Content-Type") || "").includes("application/json");
  if (!isJson) throw new Error("Please log in again.");

  const result = await response.json();
  if (!response.ok) throw new Error(result.message);
}

// 2. Short message in #status-banner, hidden again after a moment
function showBanner(message, isError) {
  const banner = document.getElementById("status-banner");
  banner.textContent = message;
  banner.classList.remove("hidden", ...BANNER_COLORS.success, ...BANNER_COLORS.error);
  banner.classList.add("border", ...(isError ? BANNER_COLORS.error : BANNER_COLORS.success));
  setTimeout(() => {
    banner.classList.add("hidden");
  }, 2500);
}
