/**
 * Tidy Spot experiment: receives email signups from the site and adds a row to this sheet.
 * Paste into Extensions > Apps Script of the Google Sheet that should hold the list.
 * Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone".
 */
const SHEET_NAME = "Leads";
const NOTIFY_EMAIL = "";   // optional: your address, to get an email for every signup

const COLUMNS = [
  "submitted_at", "email", "source", "product", "product_label", "make", "model", "year", "fit",
  "cart", "cart_items", "cart_value",
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid",
  "first_utm_source", "first_utm_campaign", "landing", "referrer", "device", "internal", "posthog_id", "page"
];

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const email = String(d.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) return reply("invalid");
    d.email = email;
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
      if (sh.getLastRow() === 0) { sh.appendRow(COLUMNS); sh.setFrozenRows(1); }
      sh.appendRow(COLUMNS.map(k => clean(d[k])));
    } finally {
      lock.releaseLock();
    }
    if (NOTIFY_EMAIL) {
      MailApp.sendEmail(NOTIFY_EMAIL, "Tidy Spot signup: " + email,
        [d.source, d.product_label || d.fit, [d.make, d.model, d.year].filter(String).join(" "), d.utm_campaign].filter(String).join("\n"));
    }
    return reply("ok");
  } catch (err) {
    return reply("error");
  }
}

function doGet() { return reply("Tidy Spot signup endpoint is running."); }

// Keep cells short, and stop anything that looks like a spreadsheet formula from running.
function clean(v) {
  if (v === undefined || v === null) return "";
  v = String(v).slice(0, 500);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function reply(text) { return ContentService.createTextOutput(text); }
