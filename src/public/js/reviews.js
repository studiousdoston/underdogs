// Reviews list: hide and show again, photos. Answering is in answer-card.js

// The window with the photos of one review. Returns open(buttons, index, name); buttons: the small photos of the review
function setUpPhotoWindow() {
  const dialog = document.getElementById("photo-dialog");
  const count = document.getElementById("photo-count");
  let buttons = [];
  let shown = 0;
  let photosOf = "";
  let isPressedOutside = false;

  // 1. A new <img> each time, so the last photo is never seen while the next one loads
  function draw() {
    const oldImage = document.getElementById("photo-dialog-image");
    const image = oldImage.cloneNode();
    image.src = buttons[shown].querySelector("img").src;
    image.alt = `Photo ${shown + 1} of ${photosOf}`;
    oldImage.replaceWith(image);
    count.textContent = `${shown + 1} / ${buttons.length}`;
  }

  // 2. After the last photo comes the first, so no button ever disappears
  function move(step) {
    if (buttons.length < 2) return;
    shown = (shown + step + buttons.length) % buttons.length;
    draw();
  }
  document.getElementById("photo-previous").addEventListener("click", () => move(-1));
  document.getElementById("photo-next").addEventListener("click", () => move(1));
  // On the document: after a click on the photo nothing in the window has the focus
  document.addEventListener("keydown", (e) => {
    if (!dialog.open) return;
    if (e.key === "ArrowLeft") move(-1);
    if (e.key === "ArrowRight") move(1);
  });

  // 3. A click outside closes it. The area outside and the edge of the window are both the dialog itself, so the
  // place decides. Pressing inside and letting go outside is no click outside
  function isOutside({ target, clientX, clientY }) {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return target === dialog && (clientX < left || clientX > right || clientY < top || clientY > bottom);
  }
  dialog.addEventListener("pointerdown", (e) => (isPressedOutside = isOutside(e)));
  dialog.addEventListener("click", (e) => {
    if (isPressedOutside && isOutside(e)) dialog.close();
  });

  // 4. The focus goes back to the small photo that was clicked
  return function open(reviewPhotos, index, name) {
    buttons = reviewPhotos;
    shown = index;
    photosOf = `the review by ${name}`;
    dialog.setAttribute("aria-label", `Photos of ${photosOf}`);
    document.getElementById("photo-controls").classList.toggle("hidden", buttons.length < 2);
    draw();
    dialog.addEventListener("close", () => reviewPhotos[index].focus(), { once: true });
    dialog.showModal();
  };
}

document.addEventListener("DOMContentLoaded", () => {
  const openPhotos = setUpPhotoWindow();

  // 1. The question before hiding
  function confirmHiding(name) {
    return confirm(
      `Hide this review from ${name}? Customers can't see it any more, and it doesn't count for the stars. ` +
        "Only hide spam or insults, not honest reviews with few stars.",
    );
  }

  // 2. Answering is in answer-card.js
  function setUpCard(card) {
    const hideButton = card.querySelector(".review-hide");
    const hiddenLabel = card.querySelector(".review-hidden-label");
    const name = card.dataset.name || "a former customer";

    const send = setUpAnswerCard(card, {
      url: `/admin/review/${card.dataset.id}`,
      what: "reply",
      name,
      drawMore({ isHidden }) {
        hiddenLabel.classList.toggle("hidden", !isHidden);
        hideButton.textContent = isHidden ? "Show again" : "Hide";
      },
    });

    // 3. Hide and show again
    hideButton.addEventListener("click", async () => {
      const isHidden = hiddenLabel.classList.contains("hidden"); // the new value
      if (isHidden && !confirmHiding(name)) return;
      await send("/hidden", { isHidden }, isHidden ? "The review is hidden." : "The review is visible again.");
      hideButton.focus();
    });

    // 4. Photos
    const photos = Array.from(card.querySelectorAll(".review-photo"));
    photos.forEach((button, index) => {
      button.addEventListener("click", () => openPhotos(photos, index, name));
    });
  }

  document.querySelectorAll(".review-card").forEach(setUpCard);
});
