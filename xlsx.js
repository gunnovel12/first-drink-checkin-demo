// Reads the Google Forms .xlsx export right in the browser (no upload anywhere,
// no extra library) and turns each response into a person record.

async function openZip(buf) {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("ไฟล์นี้ไม่ใช่ .xlsx");
  const count = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const td = new TextDecoder();
  const files = new Map();
  for (let i = 0; i < count; i++) {
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    files.set(td.decode(u8.subarray(p + 46, p + 46 + nl)), { method, csize, off });
    p += 46 + nl + xl + cl;
  }
  return {
    has: (name) => files.has(name),
    async text(name) {
      const f = files.get(name);
      if (!f) return null;
      const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true);
      const data = u8.subarray(start, start + f.csize);
      if (f.method === 0) return td.decode(data);
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return td.decode(await new Response(stream).arrayBuffer());
    },
  };
}

const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
const byTag = (node, tag) => [...node.getElementsByTagNameNS("*", tag)];

function colIndex(ref) {
  let n = 0;
  for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

async function readFirstSheet(buf) {
  const zip = await openZip(buf);
  const shared = [];
  const ssText = await zip.text("xl/sharedStrings.xml");
  if (ssText) {
    for (const si of byTag(xml(ssText), "si")) {
      // Skip phonetic runs (rPh); keep the visible text.
      shared.push(byTag(si, "t").filter((t) => t.parentNode.localName !== "rPh").map((t) => t.textContent).join(""));
    }
  }
  // First sheet in workbook order.
  let sheetPath = "xl/worksheets/sheet1.xml";
  try {
    const wb = xml(await zip.text("xl/workbook.xml"));
    const rels = xml(await zip.text("xl/_rels/workbook.xml.rels"));
    const first = byTag(wb, "sheet")[0];
    const rid = first.getAttribute("r:id") || first.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const rel = byTag(rels, "Relationship").find((r) => r.getAttribute("Id") === rid);
    if (rel) {
      const t = rel.getAttribute("Target").replace(/^\/?xl\//, "").replace(/^\//, "");
      if (zip.has("xl/" + t)) sheetPath = "xl/" + t;
    }
  } catch { /* fall back to sheet1 */ }

  const rows = [];
  for (const r of byTag(xml(await zip.text(sheetPath)), "row")) {
    const row = [];
    for (const c of byTag(r, "c")) {
      const t = c.getAttribute("t");
      const v = byTag(c, "v")[0];
      let val = "";
      if (t === "inlineStr") val = byTag(c, "t").map((x) => x.textContent).join("");
      else if (v) val = t === "s" ? shared[Number(v.textContent)] ?? "" : v.textContent;
      row[colIndex(c.getAttribute("r"))] = val;
    }
    rows.push(Array.from(row, (x) => x ?? ""));
  }
  return rows;
}

const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const clean = (s) => {
  const v = norm(s);
  return /^(-|_|—|"\s*-\s*"|ไม่มี|ไม่มีค่ะ|ไม่มีครับ|no|none)$/i.test(v) ? "" : v;
};

export const DRINK_LEVELS = ["ดื่มมาก", "ดื่มกลาง", "ดื่มน้อย", "ไม่ดื่ม"];
function drinkLevel(s) {
  const v = norm(s);
  if (v.includes("ไม่ดื่ม")) return "ไม่ดื่ม";
  if (v.includes("มาก")) return "ดื่มมาก";
  if (v.includes("กลาง")) return "ดื่มกลาง";
  if (v.includes("น้อย")) return "ดื่มน้อย";
  return "";
}

export async function parseResponses(buf) {
  const rows = await readFirstSheet(buf);
  if (rows.length < 2) throw new Error("ไม่พบข้อมูลในไฟล์");
  const head = rows[0].map(norm);
  const col = (pred) => head.findIndex(pred);
  const cols = (pred) => head.map((h, i) => (pred(h) ? i : -1)).filter((i) => i >= 0);
  const C = {
    prefix: col((h) => h === "คำนำหน้า"),
    full: col((h) => h.startsWith("ชื่อ-สกุล (")),
    nick: col((h) => h === "ชื่อเล่น"),
    sid: col((h) => h.startsWith("รหัสนักศึกษา")),
    phone: col((h) => h === "เบอร์โทรศัพท์"),
    travel: col((h) => h.startsWith("วิธีการเดินทาง")),
    disease: col((h) => h.startsWith("โรคประจำตัว")),
    drugFood: col((h) => h.startsWith("ยา / อาหารที่แพ้")),
    otherAllergy: col((h) => h.startsWith("แพ้สิ่งอื่น")),
    meds: col((h) => h.startsWith("ยาที่ต้องทาน")),
    blood: col((h) => h.startsWith("กรุ๊ปเลือด")),
    alcohol: col((h) => h.includes("แพ้แอลกอฮอล์หรือไม่")),
    alcoholDetail: col((h) => h.startsWith("รายละเอียดที่แพ้แอลกอฮอล์")),
    drink: col((h) => h.startsWith("ระดับการดื่ม")),
    parentPhone: col((h) => h.startsWith("เบอร์โทรติดต่อผู้ปกครอง")),
    stay: col((h) => h.startsWith("ที่พักในคืนวันงาน")),
    sendNote: col((h) => h.startsWith("สิ่งที่ควรรู้สำหรับการพาไปส่ง")),
  };
  const stayCols = cols((h) => h.startsWith("ระบุ"));
  const roommateCols = cols((h) => h.startsWith("ชื่อรูมเมท"));
  if (C.full < 0 || C.nick < 0 || C.drink < 0) {
    throw new Error("หัวตารางไม่ตรงกับแบบฟอร์ม First Drink (ไม่พบคอลัมน์ ชื่อ-สกุล / ชื่อเล่น / ระดับการดื่ม)");
  }
  const get = (r, i) => (i >= 0 ? clean(r[i]) : "");

  const people = [];
  const seen = new Set();
  for (const r of rows.slice(1)) {
    const full = get(r, C.full);
    const nick = get(r, C.nick);
    if (!full && !nick) continue;
    let sid = get(r, C.sid);
    if (/^[\d.]+e\+?\d+$/i.test(sid) || /^\d+\.0+$/.test(sid)) sid = String(Math.round(Number(sid)));
    const [first = "", ...rest] = full.split(" ");
    const prefix = get(r, C.prefix);
    let id = (sid || `${full}-${nick}`).replace(/[^\p{L}\p{N}_-]/gu, "_").slice(0, 60);
    while (seen.has(id)) id += "_";
    seen.add(id);
    people.push({
      id,
      sid,
      prefix,
      gender: prefix === "นาย" ? "ชาย" : prefix === "นางสาว" || prefix === "นาง" ? "หญิง" : "",
      first,
      last: rest.join(" "),
      nick,
      phone: get(r, C.phone),
      travel: get(r, C.travel),
      disease: get(r, C.disease),
      drugFood: get(r, C.drugFood),
      otherAllergy: get(r, C.otherAllergy),
      meds: get(r, C.meds),
      blood: get(r, C.blood).toUpperCase(),
      alcohol: get(r, C.alcohol) === "แพ้",
      alcoholDetail: get(r, C.alcoholDetail),
      drink: drinkLevel(get(r, C.drink)),
      parentPhone: get(r, C.parentPhone),
      stay: get(r, C.stay),
      stayDetail: stayCols.map((i) => get(r, i)).filter(Boolean).join(" · "),
      roommate: roommateCols.map((i) => get(r, i)).filter(Boolean).join(" · "),
      sendNote: get(r, C.sendNote),
    });
  }
  return people;
}
