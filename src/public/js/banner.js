// Short message in #status-banner (includes/status-banner.ejs), hidden again after a moment.
// stays: true keeps it until the next message
let bannerTimer = null;

function showBanner(message, isError, { stays = false } = {}) {
  const banner = document.getElementById("status-banner");
  banner.textContent = message;
  banner.classList.toggle("tone-error", isError);
  banner.classList.toggle("tone-success", !isError);
  banner.classList.remove("hidden");

  clearTimeout(bannerTimer); // else the timer of the last message would hide this one too early
  if (!stays) bannerTimer = setTimeout(() => banner.classList.add("hidden"), 3500);
}
