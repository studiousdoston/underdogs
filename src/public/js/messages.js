// Messages list: mark as answered or new, delete, and the number in the menu. Answering is in answer-card.js
document.addEventListener("DOMContentLoaded", () => {
  const menuNumber = document.getElementById("new-messages");
  const listCount = document.getElementById("list-count");

  // 1. The number in the menu, hidden if there is none or it couldn't be counted (null)
  function drawMenuNumber(newMessages) {
    menuNumber.classList.toggle("hidden", !newMessages);
    menuNumber.querySelector(".new-messages-count").textContent = newMessages ?? "";
  }

  // 2. After deleting: the card goes away, the other cards stay as they are, also with an open answer.
  // The last card: load the list again, for the page before or the empty list
  function removeCard(card) {
    const next = card.nextElementSibling ?? card.previousElementSibling;
    card.remove();
    if (!next) return window.location.reload();

    const total = Number.parseInt(listCount.textContent, 10) - 1;
    listCount.textContent = `${total} ${total === 1 ? "message" : "messages"}`;
    next.querySelector(".message-delete").focus();
  }

  function setUpCard(card) {
    const find = (selector) => card.querySelector(selector);
    const answeredLabel = find(".message-answered");
    const markButton = find(".message-mark"); // only without an account
    const name = card.dataset.name || "a former customer";

    const send = setUpAnswerCard(card, {
      url: `/admin/message/${card.dataset.id}`,
      what: "answer",
      name,
      drawMore({ isAnswered, newMessages }) {
        find(".message-new").classList.toggle("hidden", isAnswered);
        answeredLabel.classList.toggle("hidden", !isAnswered);
        if (markButton) markButton.textContent = isAnswered ? "Mark as new" : "Mark as answered";
        drawMenuNumber(newMessages);
      },
    });

    // 3. A guest is answered by email, so the admin says when it is done
    markButton?.addEventListener("click", async () => {
      const isAnswered = answeredLabel.classList.contains("hidden"); // the new value
      await send("/answered", { isAnswered }, isAnswered ? "Marked as answered." : "The message is new again.");
      markButton.focus();
    });

    // 4. Delete the whole message
    find(".message-delete").addEventListener("click", async () => {
      const note = "inStore" in card.dataset ? "It is also removed from their messages in the store." : "";
      if (!confirmRemoval(`the message from ${name}`, { note })) return;
      await send("/delete", {}, "The message was deleted.", ({ newMessages }) => {
        drawMenuNumber(newMessages);
        removeCard(card);
      });
    });
  }

  document.querySelectorAll(".message-card").forEach(setUpCard);
});
