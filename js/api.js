/**
 * QR Menu Pro – API layer.
 * Replaces google.script.run with a plain HTTPS GET to the Apps Script web app.
 * Only the public, read-only getPublicMenu action is used here.
 */
const QRMenuAPI = (function () {

  const TIMEOUT_MS = 20000;

  function getPublicMenu(businessId) {
    const url = QRMenuConfig.API_URL +
      "?action=getPublicMenu&businessId=" + encodeURIComponent(businessId);

    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);

    // No custom headers and no POST: keeps this a "simple" request so the browser
    // does not need a CORS preflight (Apps Script cannot answer one).
    return fetch(url, { method: "GET", redirect: "follow", signal: controller.signal })
      .then(function (res) {
        if (!res.ok) throw new Error("Server error (" + res.status + ")");
        return res.text();
      })
      .then(function (text) {
        try { return JSON.parse(text); }
        catch (e) { throw new Error("The menu service returned an unexpected response."); }
      })
      .catch(function (err) {
        if (err && err.name === "AbortError") throw new Error("The menu took too long to load.");
        throw err;
      })
      .finally(function () { clearTimeout(timer); });
  }

  return { getPublicMenu: getPublicMenu };
})();
