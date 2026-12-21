# QR Menu Pro – Customer Site

Standalone customer menu. Same design as the Apps Script page; data still comes from your existing Google Sheet via the Apps Script web app.

## Setup
1. Apps Script: apply `apps-script/PublicApi_patch.gs` (3 steps inside the file), then redeploy as a new version of the SAME deployment.
2. Put your `/exec` URL in `js/config.js` (`API_URL`).
3. Run locally from the project root (paths are root-absolute): `npx serve .` or VS Code Live Server.
4. Deploy: `firebase init hosting` (public dir `.`, single-page app: No, keep existing firebase.json) then `firebase deploy`.
5. Connect the custom domain in Firebase Console > Hosting.
6. In the manager dashboard QR page, paste the customer URL, e.g. `https://menu.example.com/?b=BIZ001`.

## Choosing the restaurant
`/?b=BIZ002` or `/r/BIZ002`. With no id, `DEFAULT_BUSINESS_ID` is used.

## Files
- `index.html`, `css/style.css`: markup and styles copied unchanged from the original page.
- `js/app.js`: original customer logic; only the data call changed.
- `js/api.js`: fetch() replacement for google.script.run.
- `js/config.js`: API URL and restaurant id resolution.
