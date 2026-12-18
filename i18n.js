// Portfolio demo: Thai / English switch.
// The app itself writes Thai. In English mode this file swaps every Thai text it knows for English,
// on screen and in pop-up messages, and keeps doing so as the page changes. Thai mode shows the original.

const EN = {
  // header, gate, status
  "First Drink · เช็คชื่อ": "First Drink · Check-in",
  "กำลังเชื่อมต่อ…": "Connecting…", "ยังไม่ได้เข้าสู่ระบบ": "Not signed in", "กำลังตรวจสอบสิทธิ์…": "Checking access…",
  "ออนไลน์ · ทุกคนเห็นการเปลี่ยนแปลงทันที": "Online · everyone sees changes instantly",
  "ออฟไลน์ · จะซิงก์เมื่อกลับมาออนไลน์": "Offline · will sync when back online",
  "เข้าถึงฐานข้อมูลไม่ได้": "Can't reach the database", "ไม่มีสิทธิ์": "No access",
  "คัดลอกลิงก์": "Copy link", "คัดลอกแล้ว!": "Copied!", "คัดลอกลิงก์นี้ส่งให้ทีมงาน:": "Copy this link for your staff:",
  "ส่งออก Google Sheet": "Export to Google Sheet", "กำลังส่งออก…": "Exporting…", "นำเข้า .xlsx": "Import .xlsx",
  "ออกจากระบบ": "Sign out", "ออกจากระบบ / ใช้บัญชีอื่น": "Sign out / use another account", "ออกจากระบบบนเครื่องนี้?": "Sign out on this device?",
  "เข้าสู่ระบบ": "Sign in", "เข้าสู่ระบบด้วย Google": "Sign in with Google", "เข้าสู่ระบบ (บัญชีเดโม)": "Sign in (demo account)",
  "รีเซ็ตเดโม": "Reset demo", "ล้างการเปลี่ยนแปลงทั้งหมด": "Undo all changes",
  "รีเซ็ตข้อมูลเดโมกลับเป็นค่าเริ่มต้น?": "Reset the demo data to how it started?", "รีเซ็ตข้อมูลเดโมแล้ว": "Demo data reset",
  "ทีมงานเดโม": "Demo staff",
  "เวอร์ชันเดโมสำหรับพอร์ตโฟลิโอ · ข้อมูลทั้งหมดเป็นข้อมูลสมมติ · กดปุ่มด้านล่างเพื่อเข้าใช้ในฐานะทีมงานเดโม (ของจริงใช้ Google Sign-In + รายชื่ออีเมลที่อนุญาต)":
    "Portfolio demo · all data is fictional · press the button below to enter as demo staff (the real app uses Google Sign-In and an approved email list)",
  "เดโม: ข้อมูลสมมติ เก็บในเบราว์เซอร์นี้เท่านั้น · เปิดหน้านี้ 2 แท็บ แล้วลองติ๊ก จะเห็นอัปเดตพร้อมกันแบบเรียลไทม์":
    "Demo: fictional data, stored only in this browser · open this page in 2 tabs and tick a box to see real-time sync",
  "เดโม: ดาวน์โหลดไฟล์ CSV แล้ว": "Demo: CSV downloaded",
  "ของจริงจะสร้าง/อัปเดต Google Sheet ใน Drive ของทีมงาน": "the real app creates or updates a Google Sheet in the staff member's Drive",
  "ดาวน์โหลดอีกครั้ง": "Download again",
  "ยังไม่มีข้อมูลให้ส่งออก": "Nothing to export yet", "ยกเลิกการส่งออก": "Export cancelled",
  // stats, tabs
  "ภาพรวม": "Overview", "ทั้งหมด": "All", "มาแล้ว": "Arrived", "อยู่ในงาน": "At the event", "กำลังกลับ": "On the way home",
  "กลับแล้ว": "Home", "ยังไม่มา": "Not here yet",
  "รายชื่อ": "List", "สรุป (กราฟ)": "Summary (charts)", "คู่มือ": "Manual", "ทีมงาน": "Staff",
  // filters
  "ค้นหา": "Search",
  "ค้นหา ID / ชื่อ / นามสกุล / ชื่อเล่น / รหัส / ชาย / หญิง / ระดับการดื่ม…": "Search ID / name / surname / nickname / student ID / male / female / drink level…",
  "เพศ": "Gender", "ทุกเพศ": "All genders", "ชาย": "Male", "หญิง": "Female",
  "สถานะ": "Status", "ทุกสถานะ": "All statuses", "มาแล้ว · ยังไม่กลับ": "Arrived · not left yet", "มาแล้ว (ทั้งหมด)": "Arrived (all)",
  "ที่พัก": "Stay", "ทุกที่พัก": "All stays", "1 · หอใน": "1 · Campus dorm", "2 · ใกล้ KMITL": "2 · Near campus", "3 · ไม่ใกล้": "3 · Not near",
  "ยังไม่แน่ใจที่พัก": "Stay not confirmed",
  "ระดับการดื่ม": "Drink level", "ดื่มมาก": "Heavy", "ดื่มกลาง": "Moderate", "ดื่มน้อย": "Light", "ไม่ดื่ม": "None",
  "แพ้/เฝ้าระวัง": "Allergy/watch", "ไม่มีแพ้/เฝ้าระวัง": "No allergy/watch", "ล้างตัวกรอง": "Clear filters",
  "ไม่พบคนที่ตรงกับการค้นหา/ตัวกรอง": "No one matches the search/filters",
  "ยังไม่มีรายชื่อ · กด “นำเข้า .xlsx” แล้วเลือกไฟล์คำตอบจาก Google Forms": "No list yet · press “Import .xlsx” and choose the Google Forms responses file",
  // ID guide
  "วิธีอ่าน ID": "How to read the ID", "(แตะเพื่อซ่อน/แสดง)": "(tap to hide/show)", "อ่านคู่มือฉบับเต็ม →": "Read the full manual →",
  "1. แพ้/เฝ้าระวัง": "1. Allergy/watch", "2. ระดับการดื่ม (สี)": "2. Drink level (colour)", "3. ที่พักคืนงาน": "3. Where they stay tonight",
  "4. เพศ": "4. Gender", "5. หมายเลขประจำตัว": "5. Personal number",
  "แพ้แอลกอฮอล์ / เฝ้าระวัง → ดูแลพิเศษ": "Alcohol allergy / watch list → extra care", "ไม่มี": "None",
  "ดื่มมาก · แดง": "Heavy · red", "ดื่มกลาง · เหลือง": "Moderate · yellow", "ดื่มน้อย · เขียว": "Light · green", "ไม่ดื่ม · ฟ้า": "None · blue", "ไม่ระบุ": "Not given",
  "หอใน KMITL": "Campus dorm", "ใกล้ KMITL (เกกีงาม / RNP / ฉลองกรุง 1)": "Near campus (inside the mapped area)", "ไม่ใกล้ / บ้าน / คอนโด": "Not near / home / condo",
  "เลขของคนนั้น ไม่เปลี่ยน แม้ข้อมูลอื่นเปลี่ยน": "Their own number; never changes, even if other details do",
  "ค้นหาด้วย ID ได้ เช่น พิมพ์ AR (แพ้ + ดื่มมาก), 1M (หอใน ชาย) หรือ 007 · แตะค้างที่ ID ในรายชื่อเพื่อดูคำอธิบาย":
    "You can search by ID, e.g. AR (allergy + heavy), 1M (campus dorm, male) or 007 · hover or long-press an ID to see what it means",
  "ID: แพ้/เฝ้าระวัง · ระดับการดื่ม · ที่พัก · เพศ · หมายเลข": "ID: allergy/watch · drink level · stay · gender · number",
  "ไม่มีแพ้/เฝ้าระวัง ": "No allergy/watch ", "ไม่ระบุระดับ": "Level not given", "ไม่ระบุเพศ": "Gender not given",
  "(รอผู้ดูแล)": "(waiting for admin)", "รอผู้ดูแล": "waiting for admin",
  // zones
  "หอใน": "Campus dorm", "หอใน (KMITL)": "Campus dorm", "ใกล้": "Near", "ใกล้ KMITL": "Near campus", "ไกล": "Far", "ไม่ใกล้": "Not near",
  "ตรวจสอบที่พัก": "check stay", "ทีมงานเลือก": "set by staff", "ยังไม่แน่ใจ": "not sure",
  "หอนอก": "Off-campus dorm", "คอนโด": "Condo", "บ้าน": "Home", "อัตโนมัติ": "Automatic",
  // row
  "ข้อมูลเพิ่มเติม": "More details", "ทำเครื่องหมาย แพ้/เฝ้าระวัง ด้วยมือ": "Mark as allergy/watch manually",
  "แพ้แอลกอฮอล์ (จากแบบฟอร์ม) · ทำเครื่องหมายเฝ้าระวังเพิ่ม": "Alcohol allergy (from the form) · also mark for watch",
  "ที่พักสำหรับ ID": "Stay for the ID", "1 · หอใน (KMITL)": "1 · Campus dorm", "2 · ใกล้ KMITL": "2 · Near campus",
  "เบอร์โทร": "Phone", "ผู้ปกครอง": "Parent", "กรุ๊ปเลือด": "Blood type", "แพ้แอลกอฮอล์": "Alcohol allergy", "แพ้": "Allergic", "ไม่แพ้": "Not allergic",
  "โรคประจำตัว": "Medical conditions", "ยา/อาหารที่แพ้": "Drug/food allergies", "แพ้สิ่งอื่น": "Other allergies", "ยาประจำ": "Regular medication", "ยาที่ทานประจำ": "Regular medication",
  "ที่พักคืนงาน": "Staying tonight", "รูมเมท": "Roommate", "ข้อควรรู้ตอนไปส่ง": "Notes for taking them home", "เดินทางมาโดย": "Came by",
  "(ไม่มีชื่อ)": "(no name)", "นาย": "Mr.", "นางสาว": "Ms.", "นาง": "Mrs.",
  // charts
  "ใช้ตัวกรองจากหน้ารายชื่อด้วย": "Also apply the list filters",
  // staff tab
  "ทีมงานที่เข้าใช้ได้": "Staff who can sign in",
  "เฉพาะอีเมลในรายการนี้ที่เข้าสู่ระบบด้วย Google แล้วเห็นข้อมูลได้ ลบสิทธิ์แล้วจะเข้าไม่ได้ทันที":
    "Only emails on this list can see the data after signing in with Google. Removing someone locks them out at once.",
  "อีเมล Gmail ของทีมงาน": "Staff Gmail address", "อีเมลทีมงาน": "Staff email", "เพิ่ม": "Add", "ลบสิทธิ์": "Remove",
  "ผู้ดูแล (คุณ)": "admin (you)", "อีเมลไม่ถูกต้อง": "Invalid email",
  "ข้อมูลทั้งหมด (รายชื่อ + รายชื่อทีมงาน) จะถูกปิดและลบอัตโนมัติ 20/12/2026 เวลา 00:00":
    "All data (people + staff list) locks and is deleted automatically on 20/12/2026 at 00:00",
  "เขียนข้อมูลล่าสุดลง Google Sheet ใน Drive ของคุณ": "Write the latest data to a Google Sheet in your Drive",
  // export columns (CSV)
  "ชื่อเล่น": "Nickname", "คำนำหน้า": "Title", "ชื่อ-สกุล": "Full name", "รหัสนักศึกษา": "Student ID",
  "รายละเอียดที่แพ้แอลกอฮอล์": "Alcohol allergy details", "เบอร์ผู้ปกครอง": "Parent phone", "ที่พักคืนวันงาน": "Staying tonight",
  "เวลามาถึง": "Arrived at", "เวลาออก": "Left at", "เวลาถึงที่พัก": "Home at", "ผู้บันทึก / หมายเหตุ": "Recorded by / notes",
  // made-up demo data
  "หอบหืด": "Asthma", "ภูมิแพ้อากาศ": "Hay fever", "ไมเกรน": "Migraine", "แพ้กุ้ง": "Shrimp", "แพ้ยาเพนิซิลลิน": "Penicillin", "แพ้ถั่ว": "Peanuts",
  "ยาพ่นขยายหลอดลม": "Asthma inhaler", "ดื่มแล้วผื่นขึ้น หน้าแดง": "Rash and flushing after drinking",
  "เดินมา": "Walked", "มอเตอร์ไซค์รับจ้าง": "Motorbike taxi", "รถส่วนตัว (เพื่อนขับ)": "Friend's car", "รถไฟฟ้าแอร์พอร์ตลิงก์": "Airport Rail Link",
  "ให้เพื่อนพาไปส่งถึงหน้าหอ": "A friend should walk them to their dorm", "บ้านย่านมีนบุรี": "Home in Min Buri",
};

// Texts with numbers or names in them
const PATTERNS = [
  [/^(\d{1,2}:\d{2}) (.+)$/, (m) => `${m[1]} ${tr(m[2])}`],
  [/^(นาย|นางสาว|นาง) (.+)$/, (m) => `${EN[m[1]]} ${m[2]}`],
  [/^แสดง (\d+) จาก (\d+) คน$/, "Showing $1 of $2"],
  [/^(\d+) คน · (\d+)%$/, "$1 people · $2%"],
  [/^\((\d+) คน\) · $/, "($1 people) · "],
  [/^หมายเลข (\d+)$/, "number $1"],
  [/^หมายเลข (.*)$/, (m) => "number " + tr(m[1])],
  [/^หอ (\d+) ห้อง (\w+)$/, "Dorm $1, room $2"],
  [/^น้อง(.+)$/, "$1"],
  [/^(.+) \((\d+) คน\)$/, (m) => `${tr(m[1])} (${m[2]})`],
  [/^อัตโนมัติ \((.+)\)$/, (m) => `Automatic (${tr(m[1])})`],
  [/^(\d) · (.+?)(\?)?$/, (m) => `${m[1]} · ${tr(m[2])}${m[3] || ""}`],
  [/^\[(.+?)\] (\S+) (.*)$/, (m) => `[${tr(m[1])}] ${tr(m[2])} ${tr(m[3])}`],
  [/^(มา|ออก|ถึง): ([^·]+)$/, (m) => ({ มา: "in: ", ออก: "left: ", ถึง: "home: " })[m[1]] + m[2]],
];
const TH = /[฀-๿]/;

/** English for a Thai text; anything it can't translate is left as it is. */
export function tr(text) {
  if (!text || !TH.test(text)) return text;
  const lead = text.match(/^[\s·]*/)[0], tail = text.match(/[\s·]*$/)[0];
  const t = text.slice(lead.length, text.length - tail.length);
  if (t in EN) return lead + EN[t] + tail;
  for (const [re, to] of PATTERNS) {
    const m = t.match(re);
    if (m) return lead + (typeof to === "function" ? to(m) : t.replace(re, to)) + tail;
  }
  for (const sep of [" · ", " – ", " = ", " / ", ": "]) {
    if (t.includes(sep)) return lead + t.split(sep).map(tr).join(sep) + tail;
  }
  const paren = t.match(/^(.*?)\s*\((.+)\)$/);
  if (paren && paren[1]) return lead + `${tr(paren[1])} (${tr(paren[2])})` + tail;
  return text;
}
window.__toEn = (s) => (lang === "en" ? tr(String(s ?? "")) : "");

// ---------- applying it to the page ----------
const original = new WeakMap(); // node -> its Thai text
const ATTRS = ["placeholder", "title", "aria-label"];
// First visit: Thai for Thai browsers, English for everyone else (recruiters)
let lang = localStorage.getItem("firstdrink-demo-lang") || ((navigator.language || "").toLowerCase().startsWith("th") ? "th" : "en");

function fixText(node) {
  const v = node.nodeValue;
  if (lang === "en") {
    if (!TH.test(v)) return;
    const en = tr(v);
    if (en !== v) { original.set(node, v); node.nodeValue = en; }
  } else if (original.has(node)) {
    node.nodeValue = original.get(node); original.delete(node);
  }
}
function fixAttrs(elm) {
  for (const a of ATTRS) {
    if (!elm.hasAttribute(a)) continue;
    const key = "i18n" + a.replace("-", "");
    const v = elm.getAttribute(a);
    if (lang === "en" && TH.test(v)) { elm.dataset[key] = v; elm.setAttribute(a, tr(v)); }
    else if (lang === "th" && elm.dataset[key]) { elm.setAttribute(a, elm.dataset[key]); delete elm.dataset[key]; }
  }
}
function walk(root) {
  if (root.nodeType === 3) return fixText(root);
  if (root.nodeType !== 1 || root.closest?.("script,style")) return;
  fixAttrs(root);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = it.nextNode(); n; n = it.nextNode()) n.nodeType === 3 ? fixText(n) : fixAttrs(n);
}
let busy = false;
new MutationObserver((list) => {
  if (busy || lang !== "en") return;
  busy = true;
  for (const m of list) {
    if (m.type === "characterData") fixText(m.target);
    else if (m.type === "attributes") fixAttrs(m.target);
    else m.addedNodes.forEach(walk);
  }
  busy = false;
}).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });

// pop-up messages
const _confirm = window.confirm.bind(window), _alert = window.alert.bind(window), _prompt = window.prompt.bind(window);
window.confirm = (m) => _confirm(lang === "en" ? tr(String(m)) : m);
window.alert = (m) => _alert(lang === "en" ? tr(String(m)) : m);
window.prompt = (m, d) => _prompt(lang === "en" ? tr(String(m)) : m, d);

export function setLang(next) {
  lang = next;
  localStorage.setItem("firstdrink-demo-lang", lang);
  document.documentElement.dataset.lang = lang;
  document.documentElement.lang = lang;
  document.title = lang === "en" ? "First Drink · Event check-in (portfolio demo)" : "First Drink · เว็บเช็คชื่อ (เดโมพอร์ตโฟลิโอ)";
  busy = true; walk(document.body); busy = false;
  document.querySelectorAll("[data-set-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setLang === lang)));
  dispatchEvent(new Event("langchange"));
}
export const getLang = () => lang;
document.addEventListener("click", (e) => { const b = e.target.closest("[data-set-lang]"); if (b) setLang(b.dataset.setLang); });
document.documentElement.dataset.lang = lang;
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setLang(lang)); else setLang(lang);
