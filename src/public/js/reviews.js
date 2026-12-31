// Reviews list: answer, hide and show again, photos. After an action only its card changes, so the filter, the page
// and the place stay. Texts are only written with textContent and value, never as HTML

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

  function setUpCard(card) {
    const find = (selector) => card.querySelector(selector);
    const form = find(".reply-form");
    const field = form.elements.text;
    const openButton = find(".reply-open");
    const deleteButton = find(".reply-delete");
    const hideButton = find(".review-hide");
    const hiddenLabel = find(".review-hidden-label");
    const replyText = find(".reply-text");
    const url = `/admin/review/${card.dataset.id}`;
    const name = card.dataset.name || "a former customer";

    // 2. Draw what the backend saved: { isHidden, reply: { text, date } or null }
    function draw({ isHidden, reply }) {
      hiddenLabel.classList.toggle("hidden", !isHidden);
      hideButton.textContent = isHidden ? "Show again" : "Hide";
      find(".reply-box").classList.toggle("hidden", !reply);
      deleteButton.classList.toggle("hidden", !reply);
      openButton.textContent = reply ? "Change reply" : "Reply";
      replyText.textContent = reply?.text ?? "";
      find(".reply-date").textContent = reply?.date ?? "";
    }

    // 3. Everything in the card is off while a request runs, so a double click sends one
    function setBusy(isBusy) {
      card.querySelectorAll("button, textarea").forEach((element) => (element.disabled = isBusy));
    }

    // 4. One request. Returns false after an error; its message stays until the next one
    async function send(path, body, message) {
      setBusy(true);
      try {
        const { data } = await postJson(url + path, body);
        draw(data);
        showBanner(message, false);
        return true;
      } catch (err) {
        console.error(err);
        showBanner(err.message || "This could not be saved. Try again.", true, { stays: true });
        return false;
      } finally {
        setBusy(false);
      }
    }

    // 5. The field for the reply
    function showCount() {
      find(".reply-count").textContent = `${field.value.length} / ${field.maxLength}`;
    }
    function showForm(isOpen) {
      form.classList.toggle("hidden", !isOpen);
      find(".reply-actions").classList.toggle("hidden", isOpen);
      (isOpen ? field : openButton).focus();
    }
    openButton.addEventListener("click", () => {
      hideBanner();
      field.value = replyText.textContent;
      showCount();
      showForm(true);
    });
    find(".reply-cancel").addEventListener("click", () => {
      hideBanner();
      showForm(false);
    });
    field.addEventListener("input", () => {
      hideBanner();
      showCount();
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const isSaved = await send("/reply", { text: field.value }, "Your reply was saved.");
      if (isSaved) showForm(false);
      else field.focus();
    });

    // 6. Delete the reply
    deleteButton.addEventListener("click", async () => {
      if (!confirmRemoval(`your reply to ${name}`)) return;
      await send("/reply/delete", {}, "Your reply was deleted.");
      openButton.focus();
    });

    // 7. Hide and show again
    hideButton.addEventListener("click", async () => {
      const isHidden = hiddenLabel.classList.contains("hidden"); // the new value
      if (isHidden && !confirmHiding(name)) return;
      await send("/hidden", { isHidden }, isHidden ? "The review is hidden." : "The review is visible again.");
      hideButton.focus();
    });

    // 8. Photos
    const photos = Array.from(card.querySelectorAll(".review-photo"));
    photos.forEach((button, index) => {
      button.addEventListener("click", () => openPhotos(photos, index, name));
    });
  }

  document.querySelectorAll(".review-card").forEach(setUpCard);
});
