// All three ask the admin backend and return its JSON answer. Every failure is an Error with a text for
// the banner; the text is empty if the backend sent none, so use: err.message || "own text".
// err.sizeGuideField is the wrong field of a size guide, for showWrong of size-guide-editor.js; else undefined.
// err.noAnswer is true if no answer came: then nobody knows if the backend saved something
function getJson(url) {
  return askBackend(url, { method: "GET" });
}

function postJson(url, body) {
  return askBackend(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

// With files; the browser sets the Content-Type itself
function postForm(url, formData) {
  return askBackend(url, { method: "POST", body: formData });
}

async function askBackend(url, options) {
  const { ok, isJson, result } = await fetchAnswer(url, options);

  // verifyAdmin answers with an HTML page (status 200) when the session has ended
  if (ok && !isJson) throw new Error("Please log in again.");
  if (!ok) {
    const { message, sizeGuideField } = result;
    throw Object.assign(new Error(message), { sizeGuideField });
  }
  return result;
}

async function fetchAnswer(url, options) {
  try {
    const response = await fetch(url, options);
    const isJson = (response.headers.get("Content-Type") || "").includes("application/json");
    return { ok: response.ok, isJson, result: isJson ? await response.json() : {} };
  } catch (err) {
    console.error(err);
    const error = new Error("Can't reach the server. Please try again.");
    error.noAnswer = true;
    throw error;
  }
}
