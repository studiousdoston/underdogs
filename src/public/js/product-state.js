// The colors of the product form while they are edited, and the text for the backend. Draws nothing.
// colors: [{ color, photos: [{ url, path } or { url, file }], sizes: [{ size, change }] }]; change is the typed text
window.ProductState = (function () {
  const { type, options, sizeGuides, product } = JSON.parse(document.getElementById("product-data").textContent);

  let saved = null; // the product as the backend sent it last, null for a new one
  let colors = [];

  // 1. Start again from a saved product
  function load(savedProduct) {
    colors.flatMap(({ photos }) => photos).forEach(releasePhoto);
    saved = savedProduct;
    colors = savedColors().map(toColor);
  }

  // field("Name") reads clothName or accessoryName; undefined for a new product
  const field = (name) => saved?.[type + name];
  const savedColors = () => field("Colors") ?? [];
  const findSaved = (color) => savedColors().find((entry) => entry.color === color);

  const toColor = ({ color, images, variants }) => ({
    color,
    photos: images.map((path) => ({ path, url: "/" + path })),
    sizes: variants.map(({ size }) => ({ size, change: "" })),
  });

  // The preview of a new file stays in memory until it is released
  function releasePhoto({ file, url }) {
    if (file) URL.revokeObjectURL(url);
  }

  // 2. Names and stock
  const colorName = (color) => options.colors.find(({ value }) => value === color).name;
  const sizeName = (size) => options.sizes.find(({ value }) => value === size).name;

  // From the database, so a color or size that is removed and added again shows its real stock
  const stockOf = (color, size) =>
    findSaved(color)?.variants.find((variant) => variant.size === size)?.stock ?? 0;
  const colorStock = ({ color, sizes }) =>
    sizes.reduce((sum, { size }) => sum + stockOf(color, size), 0);

  // The typed text as a number: "" is 0, "+20" is 20, anything else than a whole number is null
  function readChange(text) {
    const typed = text.trim();
    if (typed === "") return 0;
    return /^[+-]?\d+$/.test(typed) ? Number(typed) : null;
  }

  // Is a number other than 0 typed anywhere?
  const hasStockChange = () =>
    colors.some(({ sizes }) => sizes.some(({ change }) => readChange(change) !== 0));

  // 3. What can still be added
  const freeColors = () =>
    options.colors.filter(({ value }) => !colors.some(({ color }) => color === value));
  const allowedSizes = (category) =>
    options.categories.find(({ value }) => value === category)?.sizes ?? [];
  const freeSizes = (entry, category) =>
    options.sizes.filter(
      ({ value }) =>
        allowedSizes(category).includes(value) && !entry.sizes.some(({ size }) => size === value),
    );
  const freePhotos = ({ photos }) => options.maxPhotos - photos.length;

  // The tables of the categories; the own table of the product is field("SizeGuide")
  const categoryName = (category) => options.categories.find(({ value }) => value === category).name;
  const guideSizes = (category) => {
    const values = options.categories.find(({ value }) => value === category)?.guideSizes ?? [];
    return options.sizes.filter(({ value }) => values.includes(value));
  };
  const findSizeGuide = (category, gender) =>
    sizeGuides.find((guide) => guide.category === category && guide.gender === gender) ?? null;
  const sizeGuideUrl = (category, gender) =>
    `/admin/size-guide?${new URLSearchParams({ type, category, for: gender })}`;

  // 4. Changes
  // A saved color that was removed comes back as it was, without photos that another color has now
  function addColor(color) {
    const before = findSaved(color);
    const entry = before ? toColor(before) : { color, photos: [], sizes: [] };
    const used = colors.flatMap(({ photos }) => photos.map(({ path }) => path));
    entry.photos = entry.photos.filter(({ path }) => !used.includes(path));
    colors.push(entry);
  }

  function removeColor(entry) {
    entry.photos.forEach(releasePhoto);
    colors = colors.filter((other) => other !== entry);
  }

  function addPhotos(entry, files) {
    entry.photos.push(...files.map((file) => ({ file, url: URL.createObjectURL(file) })));
  }

  function removePhoto(entry, photo) {
    releasePhoto(photo);
    entry.photos = entry.photos.filter((other) => other !== photo);
  }

  function makeMain(entry, photo) {
    entry.photos = [photo, ...entry.photos.filter((other) => other !== photo)];
  }

  function movePhoto(from, photo, to) {
    from.photos = from.photos.filter((other) => other !== photo);
    to.photos.push(photo);
  }

  // In the order in which the backend saves them
  function addSize(entry, size) {
    const order = options.sizes.map(({ value }) => value);
    entry.sizes.push({ size, change: "" });
    entry.sizes.sort((a, b) => order.indexOf(a.size) - order.indexOf(b.size));
  }

  function removeSize(entry, size) {
    entry.sizes = entry.sizes.filter((other) => other.size !== size);
  }

  // 5. The request: a new file is "new:0" in the JSON, its place in the list of files.
  // A change that isn't a number is sent as typed, so the backend names the color and size in its message
  function toFormData(fields) {
    const files = [];
    const toReference = ({ path, file }) => path ?? `new:${files.push(file) - 1}`;
    const json = {
      ...fields,
      colors: colors.map(({ color, photos, sizes }) => ({
        color,
        photos: photos.map(toReference),
        sizes: sizes.map(({ size, change }) => ({ size, change: readChange(change) ?? change })),
      })),
    };

    const formData = new FormData();
    formData.append("product", JSON.stringify(json));
    files.forEach((file) => formData.append("photos", file));
    return formData;
  }

  load(product);

  return {
    type, load, field, colorName, sizeName, stockOf, colorStock, readChange, hasStockChange,
    getColors: () => colors,
    getId: () => saved?._id,
    collabId: () => saved?.collabId,
    maxPhotos: options.maxPhotos,
    maxMeasurements: options.maxMeasurements,
    defaultGender: options.defaultGender,
    freeColors, allowedSizes, freeSizes, freePhotos,
    categoryName, guideSizes, findSizeGuide, sizeGuideUrl,
    addColor, removeColor, addPhotos, removePhoto, makeMain, movePhoto, addSize, removeSize,
    toFormData,
  };
})();
