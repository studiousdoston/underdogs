// A copy of a <template> of includes/product-templates.ejs
function copyTemplate(id) {
  return document.getElementById(id).content.firstElementChild.cloneNode(true);
}

// A select that works like a button with choices, for example "Add size...".
// choices: [{ value, name, disabled }]; onPick gets the value. Without choices it is off
function createPicker(label, choices, onPick) {
  const picker = copyTemplate("picker-template");
  picker.setAttribute("aria-label", label);
  picker.add(new Option(label + "…", ""));
  choices.forEach(({ value, name, disabled = false }) => {
    const option = new Option(name, value);
    option.disabled = disabled;
    picker.add(option);
  });
  picker.disabled = choices.length === 0;
  picker.addEventListener("change", () => onPick(picker.value));
  return picker;
}
