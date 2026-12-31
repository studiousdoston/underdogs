// The photos of one color box. onChange: called after every change
function renderPhotos(box, entry, onChange) {
  const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
  const colorName = ProductState.colorName(entry.color);

  const input = box.querySelector(".photo-input");
  const PHOTO_TYPES = input.accept.split(",");

  // 1. Chosen and dropped files. Only as many as the color has room for; the banner says what was left out
  function addFiles(files) {
    const images = files.filter((file) => PHOTO_TYPES.includes(file.type));
    const small = images.filter((file) => file.size <= MAX_PHOTO_BYTES);
    const added = small.slice(0, ProductState.freePhotos(entry));

    const problems = [
      images.length < files.length && "Only JPG, PNG, WebP and AVIF photos are allowed.",
      small.length < images.length && "A photo can be at most 5 MB.",
      added.length < small.length && `At most ${ProductState.maxPhotos} photos are allowed.`,
    ].filter(Boolean);
    if (added.length) {
      ProductState.addPhotos(entry, added);
      onChange();
    }
    // After onChange, because a change hides the message
    if (problems.length) showBanner(`${colorName}: ${problems.join(" ")}`, true);
  }

  function onRemove(photo) {
    if (!confirmRemoval(`this photo from ${colorName}`)) return;
    ProductState.removePhoto(entry, photo);
    onChange();
  }

  // 2. "Move to White"; a color that is full can't be chosen
  function createMovePicker(photo) {
    const others = ProductState.getColors().filter((other) => other !== entry);
    const choices = others.map((other) => {
      const isFull = ProductState.freePhotos(other) <= 0;
      const name = `Move to ${ProductState.colorName(other.color)}`;
      return { value: other.color, name: isFull ? `${name} (full)` : name, disabled: isFull };
    });
    return createPicker("Move to", choices, (color) => {
      ProductState.movePhoto(entry, photo, others.find((other) => other.color === color));
      onChange();
    });
  }

  function createPhoto(photo, index) {
    const item = copyTemplate("photo-template");
    const image = item.querySelector("img");
    image.src = photo.url;
    image.alt = `${colorName}, photo ${index + 1}`;

    const makeMain = item.querySelector(".make-main");
    item.querySelector(".main-label").classList.toggle("hidden", index !== 0);
    makeMain.classList.toggle("invisible", index === 0);
    makeMain.addEventListener("click", () => {
      ProductState.makeMain(entry, photo);
      onChange();
    });

    const movePicker = createMovePicker(photo);
    movePicker.classList.add("w-full");
    item.querySelector(".move-photo").append(movePicker);
    item.querySelector(".remove-photo").addEventListener("click", () => onRemove(photo));
    return item;
  }

  // 3. Draw
  const addButton = box.querySelector(".add-photos");
  box.querySelector(".photo-count").textContent = `Photos (${entry.photos.length} of ${ProductState.maxPhotos})`;
  box.querySelector(".photo-list").replaceChildren(...entry.photos.map(createPhoto));
  addButton.disabled = ProductState.freePhotos(entry) <= 0;
  addButton.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    addFiles(Array.from(input.files));
    input.value = ""; // so a refused photo can be chosen again
  });
  enableDrop(box, addFiles);
}
