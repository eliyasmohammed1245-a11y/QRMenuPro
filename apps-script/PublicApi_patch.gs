/**
 * ADDITIVE patch for Code.gs: lets the standalone customer site read the public menu as JSON.
 * Nothing existing is changed or removed; the manager dashboard keeps working as before.
 *
 * 1) Paste this function anywhere in Code.gs.
 * 2) At the VERY TOP of your existing doGet(e), add these two lines:
 *
 *      const api = handlePublicApi_(e);
 *      if (api) return api;
 *
 * 3) Deploy > Manage deployments > edit the existing web-app deployment > Version: New version > Deploy.
 *    The /exec URL stays the same. The deployment must be "Execute as: Me" and "Who has access: Anyone".
 *
 * Security: only the read-only getPublicMenu action is exposed. No manager function can be called
 * through this route, and no login or admin data is returned beyond what getPublicMenu already
 * returns to customers today.
 */
function handlePublicApi_(e) {
  const p = (e && e.parameter) || {};
  if (p.action !== "getPublicMenu") return null;   // not an API call -> normal doGet continues

  let out;
  try {
    const id = String(p.businessId || "").trim();
    out = id ? getPublicMenu(id) : { success: false, message: "Missing business id." };
  } catch (err) {
    out = { success: false, message: "Could not load menu." };
  }
  return ContentService
    .createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}
