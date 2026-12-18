// Writes the live check-in list into a Google Sheet in the signed-in admin's Drive.
// Uses the Google Sheets API with a "drive.file" token, which only reaches files this page created.

const API = "https://sheets.googleapis.com/v4/spreadsheets";
const TAB = "เช็คชื่อ";
const FIRST = 4;   // 0-based row where people start (row 5 in the sheet)
const SPARE = 20;  // empty rows for walk-ins
const HEAD = ["ID", "ชื่อเล่น", "คำนำหน้า", "ชื่อ-สกุล", "รหัสนักศึกษา", "เพศ", "ระดับการดื่ม", "แพ้/เฝ้าระวัง",
  "รายละเอียดที่แพ้แอลกอฮอล์", "โรคประจำตัว", "ยา/อาหารที่แพ้", "แพ้สิ่งอื่น", "ยาที่ทานประจำ", "กรุ๊ปเลือด",
  "เบอร์โทร", "เบอร์ผู้ปกครอง", "ที่พักคืนวันงาน", "มาแล้ว", "เวลามาถึง", "กำลังกลับ", "เวลาออก", "กลับแล้ว", "เวลาถึงที่พัก", "ผู้บันทึก / หมายเหตุ"];
const WIDTHS = [88, 80, 70, 180, 95, 70, 95, 105, 170, 140, 140, 120, 140, 70, 110, 190, 190, 65, 80, 70, 80, 65, 90, 220];
const COLS = HEAD.length;
const C_ARRIVED = 17, C_LEAVING = 19, C_HOME = 21; // R, T, V

const time = (ms) => ms ? new Date(ms).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }) : "";
const stamp = (d) => d.toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" });
const rgb = (h) => ({ red: parseInt(h.slice(1, 3), 16) / 255, green: parseInt(h.slice(3, 5), 16) / 255, blue: parseInt(h.slice(5, 7), 16) / 255 });
const S = (v) => (v == null || v === "" ? {} : { userEnteredValue: { stringValue: String(v) } }); // {} = empty cell
const B = (v) => ({ userEnteredValue: { boolValue: !!v } });
const F = (v) => ({ userEnteredValue: { formulaValue: v } });

/** The rows and formatting requests for one tab. Pure: no network, so it can be tested. */
export function buildRequests(sheetId, people, { exportedBy = "", now = new Date(), isWatch, code = () => "", zoneText = () => "" } = {}) {
  const n = people.length;
  const end = FIRST + n + SPARE;
  const range = (r0, r1, c0, c1) => ({ sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 });
  const body = range(FIRST, end, 0, COLS);
  const L = `${FIRST + 1}`; // first data row number, for formulas
  const rows = [
    { values: [S(""), S(""), S(`First Drink 19/12/2026 · ข้อมูลเช็คชื่อจากเว็บ · ส่งออก ${stamp(now)}${exportedBy ? " โดย " + exportedBy : ""}`)] },
    { values: [S(""), ...["ทั้งหมด", "มาแล้ว", "ยังอยู่ในงาน", "กำลังกลับ", "กลับแล้ว", "ยังไม่มา"].map(S), S(""),
      S("ข้อมูล ณ เวลาที่ส่งออก ไม่อัปเดตเอง · กดส่งออกจากเว็บอีกครั้งเพื่อดึงข้อมูลล่าสุด · ลบไฟล์นี้หลังจบงาน (20/12/2026)")] },
    { values: [S(""), F(`=COUNTA(B${L}:B)`), F(`=COUNTIF(R${L}:R,TRUE)`),
      F(`=COUNTIFS(R${L}:R,TRUE,T${L}:T,FALSE,V${L}:V,FALSE)`), F(`=COUNTIFS(T${L}:T,TRUE,V${L}:V,FALSE)`), F(`=COUNTIF(V${L}:V,TRUE)`), F("=B3-C3")] },
    { values: HEAD.map(S) },
    ...people.map((p, i) => ({ values: [
      S(code(p)), S(p.nick), S(p.prefix), S([p.first, p.last].filter(Boolean).join(" ")), S(p.sid),
      S(p.gender), S(p.drink), S(isWatch(p) ? "แพ้/เฝ้าระวัง" : ""), S(p.alcohol ? (p.alcoholDetail || "แพ้") : ""),
      S(p.disease), S(p.drugFood), S(p.otherAllergy), S(p.meds), S(p.blood), S(p.phone), S(p.parentPhone),
      S([zoneText(p) && `[${zoneText(p)}]`, p.stay, p.stayDetail].filter(Boolean).join(" ")),
      B(p.arrived), S(p.arrived ? time(p.arrivedAt) : ""), B(p.leaving), S(p.leaving ? time(p.leavingAt) : ""), B(p.home), S(p.home ? time(p.homeAt) : ""),
      S([p.arrived && p.arrivedBy ? "มา: " + p.arrivedBy : "", p.leaving && p.leavingBy ? "ออก: " + p.leavingBy : "", p.home && p.homeBy ? "ถึง: " + p.homeBy : ""].filter(Boolean).join(" · ")),
    ] })),
    ...Array.from({ length: SPARE }, () => ({ values: [...Array(C_ARRIVED).fill({}), B(false), {}, B(false), {}, B(false)] })),
  ];
  const fmt = (r, f, fields) => ({ repeatCell: { range: r, cell: { userEnteredFormat: f }, fields: fields.map((x) => "userEnteredFormat." + x).join(",") } });
  const cf = (ranges, formula, bg, fg, bold) => ({ addConditionalFormatRule: { index: 0, rule: { ranges, booleanRule: {
    condition: { type: "CUSTOM_FORMULA", values: [{ userEnteredValue: formula }] },
    format: { backgroundColorStyle: { rgbColor: rgb(bg) }, ...(fg || bold ? { textFormat: { ...(fg ? { foregroundColorStyle: { rgbColor: rgb(fg) } } : {}), ...(bold ? { bold: true } : {}) } } : {}) } } } } });
  const line = (h, style = "SOLID") => ({ style, colorStyle: { rgbColor: rgb(h) } });
  const rowParts = [range(FIRST, end, 0, 6), range(FIRST, end, 8, COLS)];
  const drink = [range(FIRST, end, 6, 7)];
  const requests = [
    { updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 0 }, rows, fields: "userEnteredValue" } },
    fmt(range(0, end, 0, COLS), { textFormat: { fontFamily: "Arial", fontSize: 10 }, verticalAlignment: "MIDDLE" }, ["textFormat.fontFamily", "textFormat.fontSize", "verticalAlignment"]),
    fmt(range(0, 1, 2, 3), { textFormat: { bold: true, fontSize: 14 }, wrapStrategy: "OVERFLOW_CELL" }, ["textFormat.bold", "textFormat.fontSize", "wrapStrategy"]),
    fmt(range(1, 2, 8, 9), { textFormat: { italic: true, foregroundColorStyle: { rgbColor: rgb("#666666") } }, wrapStrategy: "OVERFLOW_CELL" }, ["textFormat.italic", "textFormat.foregroundColorStyle", "wrapStrategy"]),
    fmt(range(1, 2, 1, 7), { textFormat: { bold: true }, horizontalAlignment: "CENTER", backgroundColorStyle: { rgbColor: rgb("#E8EAED") } }, ["textFormat.bold", "horizontalAlignment", "backgroundColorStyle"]),
    fmt(range(2, 3, 1, 7), { textFormat: { bold: true, fontSize: 14 }, horizontalAlignment: "CENTER" }, ["textFormat.bold", "textFormat.fontSize", "horizontalAlignment"]),
    { updateBorders: { range: range(1, 3, 1, 7), top: line("#BDBDBD"), bottom: line("#BDBDBD"), left: line("#BDBDBD"), right: line("#BDBDBD"), innerVertical: line("#BDBDBD") } },
    fmt(range(3, 4, 0, COLS), { textFormat: { bold: true, foregroundColorStyle: { rgbColor: rgb("#FFFFFF") } }, backgroundColorStyle: { rgbColor: rgb("#1F3864") }, horizontalAlignment: "CENTER", wrapStrategy: "WRAP" },
      ["textFormat.bold", "textFormat.foregroundColorStyle", "backgroundColorStyle", "horizontalAlignment", "wrapStrategy"]),
    { updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 4, frozenColumnCount: 2 } }, fields: "gridProperties.frozenRowCount,gridProperties.frozenColumnCount" } },
    ...[C_ARRIVED, C_LEAVING, C_HOME].map((c) => ({ setDataValidation: { range: range(FIRST, end, c, c + 1), rule: { condition: { type: "BOOLEAN" } } } })),
    ...[[0, 1], [2, 3], [4, 8], [13, 14], [17, 23]].map(([a, b]) => fmt(range(FIRST, end, a, b), { horizontalAlignment: "CENTER" }, ["horizontalAlignment"])),
    { updateBorders: { range: range(3, end, 0, COLS), innerHorizontal: line("#E0E0E0"), innerVertical: line("#E0E0E0"), bottom: line("#BDBDBD") } },
    cf(rowParts, `=$V${L}=TRUE`, "#EEEEEE", "#757575"),
    cf(rowParts, `=AND($T${L}=TRUE,$V${L}<>TRUE)`, "#FCE5CD"),
    cf(rowParts, `=AND($R${L}=TRUE,$T${L}<>TRUE,$V${L}<>TRUE)`, "#D9EAD3"),
    cf(drink, `=$G${L}="ดื่มมาก"`, "#E06666", "#FFFFFF", true),
    cf(drink, `=$G${L}="ดื่มกลาง"`, "#FFD966", null, true),
    cf(drink, `=$G${L}="ดื่มน้อย"`, "#93C47D", null, true),
    cf(drink, `=$G${L}="ไม่ดื่ม"`, "#6FA8DC", "#FFFFFF", true),
    cf([range(FIRST, end, 7, 8)], `=$H${L}<>""`, "#FFFFFF", "#000000", true),
    { updateBorders: { range: range(FIRST, end, 7, 8), left: line("#000000", "SOLID_MEDIUM"), right: line("#000000", "SOLID_MEDIUM") } },
    { setBasicFilter: { filter: { range: range(3, end, 0, COLS) } } },
    ...WIDTHS.map((w, i) => ({ updateDimensionProperties: { range: { sheetId, dimension: "COLUMNS", startIndex: i, endIndex: i + 1 }, properties: { pixelSize: w }, fields: "pixelSize" } })),
    { updateDimensionProperties: { range: { sheetId, dimension: "ROWS", startIndex: 3, endIndex: 4 }, properties: { pixelSize: 40 }, fields: "pixelSize" } },
  ];
  return { requests, rowCount: end, columnCount: COLS };
}

async function call(token, url, body, method = body ? "POST" : "GET") {
  const res = await fetch(url, {
    method,
    headers: { Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error?.message || res.statusText); e.status = res.status; throw e; }
  return data;
}

/**
 * Writes people into the signed-in person's own sheet. If this browser exported before, the same file is
 * refreshed (same link); otherwise a new sheet is created. Returns { id, url, created }.
 */
async function exportToGoogleSheet(token, people, opts) {
  // Remembered per account, so two staff sharing one browser each keep their own sheet.
  const storeKey = "firstdrink-sheet:" + (opts.owner || "");
  const savedId = localStorage.getItem(storeKey);
  const sheetId = Math.floor(Math.random() * 1e9) + 1;
  const tabProps = (rowCount, columnCount) => ({ sheetId, title: TAB, gridProperties: { rowCount, columnCount } });

  if (savedId) {
    try {
      const meta = await call(token, `${API}/${savedId}?fields=spreadsheetUrl,sheets.properties.sheetId`);
      const { requests, rowCount, columnCount } = buildRequests(sheetId, people, opts);
      const oldIds = (meta.sheets || []).map((s) => s.properties.sheetId);
      await call(token, `${API}/${savedId}:batchUpdate`, { requests: [
        { addSheet: { properties: { ...tabProps(rowCount, columnCount), title: "_new" + sheetId, index: 0 } } },
        ...oldIds.map((id) => ({ deleteSheet: { sheetId: id } })),
        { updateSheetProperties: { properties: { sheetId, title: TAB }, fields: "title" } },
        ...requests,
      ] });
      return { id: savedId, url: meta.spreadsheetUrl, created: false };
    } catch (err) {
      if (err.status !== 404 && err.status !== 403) throw err;
      localStorage.removeItem(storeKey); // deleted or not ours any more: make a new one
    }
  }

  const { requests, rowCount, columnCount } = buildRequests(sheetId, people, opts);
  const made = await call(token, API, {
    properties: { title: "First Drink 19/12/2026 · ข้อมูลเช็คชื่อ (จากเว็บ)", locale: "th_TH", timeZone: "Asia/Bangkok" },
    sheets: [{ properties: tabProps(rowCount, columnCount) }],
  });
  localStorage.setItem(storeKey, made.spreadsheetId);
  await call(token, `${API}/${made.spreadsheetId}:batchUpdate`, { requests });
  return { id: made.spreadsheetId, url: made.spreadsheetUrl, created: true };
}

/** Portfolio demo: builds the same rows as the Google Sheet export and downloads them as CSV. */
export async function exportToSheet(_token, people, opts) {
  const { requests } = buildRequests(1, people, opts);
  const rows = requests[0].updateCells.rows.slice(3, 4 + people.length).map((r) => r.values.map((c) => {
    const v = c.userEnteredValue || {};
    const x = "boolValue" in v ? (v.boolValue ? "TRUE" : "FALSE") : (v.stringValue ?? v.numberValue ?? "");
    return (typeof x === "string" && window.__toEn?.(x)) || x;
  }));
  const csv = "\ufeff" + rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "first-drink-demo.csv" });
  document.body.append(a); a.click(); a.remove();
  return { url, created: true };
}
