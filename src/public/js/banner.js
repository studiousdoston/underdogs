// Short message in #status-banner (includes/status-banner.ejs), hidden again after a moment.
// stays: true keeps it until the next message or hideBanner(). A form calls hideBanner() when something in it changes
let bannerTimer = null;

function hideBanner() {
  clearTimeout(bannerTimer); // else the timer of the last message would hide the next one too early
  document.getElementById("status-banner").classList.add("hidden");
}

function showBanner(message, isError, { stays = false } = {}) {
  hideBanner();
  const banner = document.getElementById("status-banner");
  banner.textContent = message;
  banner.classList.toggle("tone-error", isError);
  banner.classList.toggle("tone-success", !isError);
  banner.classList.remove("hidden");

  if (!stays) bannerTimer = setTimeout(hideBanner, 3500);
}
