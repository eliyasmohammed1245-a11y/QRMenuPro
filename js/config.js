/**
 * QR Menu Pro – customer site configuration.
 * Only public values belong here. Never put passwords, API keys or admin tokens in this file.
 */
const QRMenuConfig = {

  // The existing Apps Script web app (the same /exec URL the manager dashboard uses).
  // Replace with your real deployment URL.
  API_URL: "https://script.google.com/macros/s/AKfycbxtJk-eBVK7d7wZFhBn2leEzohv4WxsgxAwK3mVwNkRJTl65mw3r_eI6zP7XjQKqIm3/exec",

  // Used when the address does not say which restaurant to show.
  DEFAULT_BUSINESS_ID: "BIZ001",

  // Which restaurant to show. Supported addresses:
  //   https://menu.example.com/?b=BIZ002
  //   https://menu.example.com/r/BIZ002
  //   https://menu.example.com/        (falls back to DEFAULT_BUSINESS_ID)
  resolveBusinessId: function () {
    const fromQuery = new URLSearchParams(window.location.search).get("b");
    if (fromQuery && /^[\w-]{1,64}$/.test(fromQuery)) return fromQuery;
    const m = window.location.pathname.match(/^\/r\/([\w-]{1,64})\/?$/);
    if (m) return m[1];
    return this.DEFAULT_BUSINESS_ID;
  }
};
