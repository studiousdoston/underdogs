// Sends JSON to the admin backend and returns its answer. Every failure is an Error with a text for the
// banner; the text is empty if the backend sent none, so use: err.message || "own text"
async function postJson(url, body) {
  const response = await sendJson(url, body);
  const isJson = (response.headers.get("Content-Type") || "").includes("application/json");

  // verifyAdmin answers with an HTML page (status 200) when the session has ended
  if (response.ok && !isJson) throw new Error("Please log in again.");

  const result = isJson ? await response.json() : {};
  if (!response.ok) throw new Error(result.message);
  return result;
}

async function sendJson(url, body) {
  try {
    return await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (err) {
    console.error(err);
    throw new Error("Can't reach the server. Please try again.");
  }
}
