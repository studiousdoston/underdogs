// Asks before the "Logout" link of the menu logs out. Without a login there is no such link
document.addEventListener("DOMContentLoaded", () => {
  const link = document.getElementById("logout-link");
  if (!link) return;

  link.addEventListener("click", (e) => {
    if (!confirm("Do you want to log out?")) e.preventDefault();
  });
});
