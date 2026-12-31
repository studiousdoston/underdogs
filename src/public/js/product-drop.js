// Dropping files from the computer onto a color box. onFiles gets the dropped files as a list
const DROP_CLASSES = ["outline", "outline-2", "outline-dashed", "outline-[var(--accent)]"];
const hasFiles = (e) => e.dataTransfer.types.includes("Files");

function enableDrop(box, onFiles) {
  const setHighlight = (isOn) =>
    DROP_CLASSES.forEach((name) => box.classList.toggle(name, isOn));
  const isSaving = () => box.closest("fieldset").disabled;

  box.addEventListener("dragover", (e) => {
    if (hasFiles(e) && !isSaving()) setHighlight(true);
  });
  box.addEventListener("dragleave", (e) => {
    if (!box.contains(e.relatedTarget)) setHighlight(false); // not when it only moves inside the box
  });
  box.addEventListener("drop", (e) => {
    setHighlight(false);
    if (hasFiles(e) && !isSaving()) onFiles(Array.from(e.dataTransfer.files));
  });
}

// Everywhere on the page: else the browser would open a dropped file and leave the page
["dragover", "drop"].forEach((name) => {
  document.addEventListener(name, (e) => {
    if (hasFiles(e)) e.preventDefault();
  });
});
