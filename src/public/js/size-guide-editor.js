// The editor of one size table, used on the page "Size guides" and on the product page.
// container: gets the editor. onEdit: called when the admin changed something here.
// sizes: [{ value, name }]; table: { measurements, rows: [{ size, values }] }, or null for an empty one
function createSizeGuideEditor(container, { maxMeasurements, onEdit }) {
  const editor = copyTemplate("size-guide-template");
  const addButton = editor.querySelector(".add-measurement");
  let sizes = [];
  let measurements = []; // [{ name, numbers: Map of size -> typed text }]
  let wrong = null; // the field with a red border: { measurement, size }, without a size it is the name

  // 1. Text and numbers. A text that isn't a number is sent as typed, so the backend names the cell in its message
  function readNumber(text = "") {
    const typed = text.trim();
    if (typed === "") return null;
    return /^-?\d*[.,]?\d+$/.test(typed) ? Number(typed.replace(",", ".")) : typed;
  }

  const newMeasurement = (name = "") => ({ name, numbers: new Map() });
  const isFilled = ({ numbers }, size) => readNumber(numbers.get(size)) !== null;
  const countNumbers = (measurement) => sizes.filter(({ value }) => isFilled(measurement, value)).length;

  // 2. Changes
  function onAdd() {
    measurements.push(newMeasurement());
    onEdit();
    render();
    editor.querySelector("th:last-child .measurement-name").focus();
  }

  function onRemove(measurement) {
    const what = `the measurement ${measurement.name.trim() || "without a name"}`;
    if (!confirmRemoval(what + withNumbers(countNumbers(measurement)))) return;
    measurements = measurements.filter((other) => other !== measurement);
    onEdit();
    render();
  }

  // Until this field changes. Kept here, so the border is still there when everything is drawn again
  function markIfWrong(input, measurement, size) {
    const isWrong = () => wrong?.measurement === measurement && wrong.size === size;
    if (isWrong()) input.setAttribute("aria-invalid", "true");
    input.addEventListener("input", () => {
      if (isWrong()) wrong = null;
      input.removeAttribute("aria-invalid");
    });
  }

  // 3. Draw
  function createHead(measurement) {
    const head = copyTemplate("measurement-template");
    const input = head.querySelector(".measurement-name");
    input.value = measurement.name;
    input.setAttribute("aria-label", "Name of the measurement");
    input.addEventListener("input", () => {
      measurement.name = input.value;
      onEdit();
    });
    markIfWrong(input, measurement);
    const button = head.querySelector(".remove-measurement");
    button.disabled = measurements.length === 1;
    button.addEventListener("click", () => onRemove(measurement));
    return head;
  }

  function createCell(measurement, { value, name }) {
    const cell = copyTemplate("number-template");
    const input = cell.querySelector(".size-number");
    input.value = measurement.numbers.get(value) ?? "";
    // The name can change while the cell stays, so the label is read when the cell gets the focus
    const showLabel = () => input.setAttribute("aria-label", `${name}, ${measurement.name || "measurement"} in cm`);
    showLabel();
    input.addEventListener("focus", showLabel);
    input.addEventListener("input", () => {
      measurement.numbers.set(value, input.value);
      onEdit();
    });
    markIfWrong(input, measurement, value);
    return cell;
  }

  function createRow(size) {
    const row = document.createElement("tr");
    row.dataset.size = size.value;
    row.className = "border-b border-[var(--line)]";
    const head = document.createElement("th");
    head.scope = "row";
    head.className = "sticky left-0 z-[1] bg-[var(--input)] py-2 px-3 font-semibold whitespace-nowrap";
    head.textContent = size.name;
    row.append(head, ...measurements.map((measurement) => createCell(measurement, size)));
    return row;
  }

  function render() {
    const headRow = editor.querySelector(".measurement-list");
    headRow.replaceChildren(headRow.firstElementChild, ...measurements.map(createHead));
    editor.querySelector(".number-list").replaceChildren(...sizes.map(createRow));
    addButton.disabled = measurements.length >= maxMeasurements;
  }

  // 4. For the page
  function load(table, newSizes) {
    sizes = newSizes;
    wrong = null;
    measurements = (table?.measurements ?? [""]).map((name, index) => {
      const measurement = newMeasurement(name);
      table?.rows.forEach(({ size, values }) => measurement.numbers.set(size, String(values[index] ?? "")));
      return measurement;
    });
    render();
  }

  // field: the one the backend refused, undefined for an error about something else
  function showWrong(field) {
    wrong = field ? { measurement: measurements[field.measurement], size: field.size } : null;
    render();
    editor.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: "center", inline: "center" });
  }

  // The sizes that would lose their numbers with other sizes
  function findLostSizes(newSizes) {
    const kept = newSizes.map(({ value }) => value);
    return sizes.filter(
      ({ value }) => !kept.includes(value) && measurements.some((measurement) => isFilled(measurement, value)),
    );
  }

  // Numbers of sizes that are gone don't come back
  function setSizes(newSizes) {
    findLostSizes(newSizes).forEach(({ value }) =>
      measurements.forEach(({ numbers }) => numbers.delete(value)),
    );
    sizes = newSizes;
    render();
  }

  const read = () => ({
    measurements: measurements.map(({ name }) => name),
    rows: sizes.map(({ value }) => ({
      size: value,
      values: measurements.map(({ numbers }) => readNumber(numbers.get(value))),
    })),
  });

  // " with 5 numbers" for the questions, "" without any
  function withNumbers(count = measurements.reduce((sum, one) => sum + countNumbers(one), 0)) {
    if (count === 0) return "";
    return count === 1 ? " with 1 number" : ` with ${count} numbers`;
  }

  addButton.addEventListener("click", onAdd);
  container.replaceChildren(editor);
  return { load, setSizes, showWrong, findLostSizes, read, withNumbers };
}
