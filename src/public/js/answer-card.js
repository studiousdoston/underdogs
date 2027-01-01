// One card of a list that the admin answers (reviews, messages): its requests and the field for the answer. After an action
// only this card changes, so the filter, the page and the place stay. Texts are only written with textContent and value,
// never as HTML.
// url: the start of the address of this entry; what: "reply" or "answer"; name: who wrote the entry;
// drawMore(data): draws everything except the answer from what the backend saved.
// Returns send(path, body, message, onSaved); onSaved (instead of drawing) is for a card that goes away.
// Without .reply-form on the card (a guest) only the requests are set up
function setUpAnswerCard(card, { url, what, name, drawMore }) {
  const find = (selector) => card.querySelector(selector);
  const form = find(".reply-form");
  const openButton = find(".reply-open");
  const deleteButton = find(".reply-delete");

  // 1. Draw what the backend saved. reply: { text, date } or null
  function drawReply(reply) {
    find(".reply-box").classList.toggle("hidden", !reply);
    find(".reply-text").textContent = reply?.text ?? "";
    find(".reply-date").textContent = reply?.date ?? "";
    deleteButton.classList.toggle("hidden", !reply);
    openButton.textContent = reply ? openButton.dataset.change : openButton.dataset.open;
  }
  function draw(data) {
    if (form) drawReply(data.reply);
    drawMore(data);
  }

  // 2. Everything in the card is off while a request runs, so a double click sends one
  function setBusy(isBusy) {
    card.querySelectorAll("button, textarea").forEach((element) => (element.disabled = isBusy));
  }

  // 3. One request. Returns false after an error; its message stays until the next one
  async function send(path, body, message, onSaved = draw) {
    setBusy(true);
    try {
      const { data } = await postJson(url + path, body);
      onSaved(data);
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

  // 4. The field for the answer
  function setUpReply() {
    const field = form.elements.text;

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
      field.value = find(".reply-text").textContent;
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
      const isSaved = await send("/reply", { text: field.value }, `Your ${what} was saved.`);
      if (isSaved) showForm(false);
      else field.focus();
    });
    deleteButton.addEventListener("click", async () => {
      if (!confirmRemoval(`your ${what} to ${name}`)) return;
      await send("/reply/delete", {}, `Your ${what} was deleted.`);
      openButton.focus();
    });
  }

  if (form) setUpReply();
  return send;
}
