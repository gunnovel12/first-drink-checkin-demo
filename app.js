import { firebaseConfig } from "./firebase-config.js";
import { parseResponses, DRINK_LEVELS } from "./xlsx.js";
import { exportToSheet } from "./sheets-export.js";
import { ZONES, zoneOf, codeOf } from "./zones.js";
import { resetDemo } from "./fake/firebase-firestore.js";
import "./i18n.js";

const $ = (s) => document.querySelector(s);
const FIREBASE_SDK = "./fake/"; // portfolio demo: pretend database in the browser

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// ---------- Event settings ----------
// Only this account can see the page at first. It can approve more staff emails in the "ทีมงาน" tab.
// Stored as a SHA-256 hash so the admin's email isn't readable in the public page.
// The Firestore rules check the real email.
const ADMIN_EMAIL_SHA256 = "950074ebe40663b861167123381ca4c5b60b199e0686633bd815fec3ba11fffc";
async function isAdminEmail(email) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email.trim().toLowerCase()));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("") === ADMIN_EMAIL_SHA256;
}
// Where the people list is stored in Firestore (kept from the earlier version).
const BOARD = "demo";
// 20/12/2026 00:00 Thailand time (UTC+7). From then on nobody can read or change anything.
// Deletion: any staff page still open at that moment deletes every record; otherwise the
// records stay locked until the admin signs in, and the page deletes them at once.
const DELETE_AT = Date.UTC(2099, 0, 1); // demo never closes

function setStatus(kind, text) { $("#status").className = "status " + kind; $("#statusText").textContent = text; }
function banner(text) { const b = $("#banner"); b.textContent = text; b.hidden = !text; }

function showGate(title, text, { signIn = false, signOut = false } = {}) {
  document.body.classList.add("locked");
  $("#gate").hidden = false;
  $("#gateTitle").textContent = title;
  $("#gateText").textContent = text;
  $("#signInBtn").hidden = !signIn;
  $("#gateSignOut").hidden = !signOut;
  $("#gateMsg").textContent = "";
}
function hideGate() { $("#gate").hidden = true; document.body.classList.remove("locked"); }

const ended = () => Date.now() >= DELETE_AT;

// ---------- Firebase ----------
const { initializeApp } = await import(FIREBASE_SDK + "firebase-app.js");
const fa = await import(FIREBASE_SDK + "firebase-auth.js");
const fs = await import(FIREBASE_SDK + "firebase-firestore.js");
const fbApp = initializeApp(firebaseConfig);
const auth = fa.getAuth(fbApp);
const db = fs.getFirestore(fbApp);
const peopleCol = fs.collection(db, "boards", BOARD, "people");
const staffDoc = fs.doc(db, "config", "staff");
const EXPIRE = fs.Timestamp.fromMillis(DELETE_AT);

let me = "";        // display name
let myEmail = "";   // verified Google email
let isAdmin = false;

const IMPORT_FIELDS = ["sid", "prefix", "gender", "first", "last", "nick", "phone", "travel", "disease", "drugFood",
  "otherAllergy", "meds", "blood", "alcohol", "alcoholDetail", "drink", "parentPhone", "stay", "stayDetail", "roommate", "sendNote"];
const pick = (p) => Object.fromEntries(IMPORT_FIELDS.map((k) => [k, p[k] ?? (k === "alcohol" ? false : "")]));
const stamp = () => ({ updatedBy: myEmail, updatedAt: Date.now(), expireAt: EXPIRE });

const store = {
  subscribePeople(cb, onErr) {
    return fs.onSnapshot(peopleCol, { includeMetadataChanges: true },
      (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })), snap.metadata.fromCache), onErr);
  },
  async importPeople(list) {
    for (let i = 0; i < list.length; i += 400) {
      const batch = fs.writeBatch(db);
      for (const p of list.slice(i, i + 400)) batch.set(fs.doc(peopleCol, p.id), { ...pick(p), ...stamp() }, { merge: true });
      await batch.commit();
    }
  },
  setFields: (id, patch) => fs.updateDoc(fs.doc(peopleCol, id), { ...patch, ...stamp() }),
  // Delete these records. The rules only allow it after DELETE_AT (server time),
  // so retry for a while in case this device's clock runs a little fast.
  async deleteIds(ids) {
    for (let attempt = 0; attempt < 20; attempt++) {
      try {
        for (let i = 0; i < ids.length; i += 400) {
          const batch = fs.writeBatch(db);
          for (const id of ids.slice(i, i + 400)) batch.delete(fs.doc(peopleCol, id));
          await batch.commit();
        }
        return true;
      } catch (err) {
        console.warn("delete not allowed yet, retrying", err.code);
        await new Promise((r) => setTimeout(r, 15000));
      }
    }
    return false;
  },
  // Gives each person a running number that never changes (admin only, so two pages can't clash).
  async assignNumbers(list) {
    for (let i = 0; i < list.length; i += 400) {
      const batch = fs.writeBatch(db);
      for (const [id, no] of list.slice(i, i + 400)) batch.update(fs.doc(peopleCol, id), { no, ...stamp() });
      await batch.commit();
    }
  },
  // Older documents were saved before the delete date existed: give them the delete date.
  async addExpiry(ids) {
    for (let i = 0; i < ids.length; i += 400) {
      const batch = fs.writeBatch(db);
      for (const id of ids.slice(i, i + 400)) batch.update(fs.doc(peopleCol, id), stamp());
      await batch.commit();
    }
  },
};

// ---------- Sign in ----------
const provider = new fa.GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

$("#signInBtn").addEventListener("click", async () => {
  $("#gateMsg").textContent = "";
  try {
    await fa.signInWithPopup(auth, provider);
  } catch (err) {
    if (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment") {
      await fa.signInWithRedirect(auth, provider);
    } else if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
      console.error(err);
      $("#gateMsg").textContent = err.code === "auth/unauthorized-domain"
        ? "เว็บไซต์นี้ยังไม่ได้รับอนุญาตใน Firebase (Authorized domains)"
        : "เข้าสู่ระบบไม่สำเร็จ: " + (err.message || err);
    }
  }
});
const doSignOut = async () => { await fa.signOut(auth); location.reload(); };
$("#gateSignOut").addEventListener("click", doSignOut);
$("#logoutBtn").addEventListener("click", () => { if (confirm("ออกจากระบบบนเครื่องนี้?")) doSignOut(); });

let started = false;
fa.getRedirectResult(auth).catch((err) => console.error(err));
async function adminCleanup() {
  showGate("งานจบแล้ว", "กำลังลบข้อมูลผู้เข้าร่วมทั้งหมด…", { signOut: true });
  try {
    const snap = await fs.getDocs(peopleCol);
    const ok = await store.deleteIds(snap.docs.map((d) => d.id));
    await fs.deleteDoc(staffDoc).catch(() => {});
    $("#gateText").textContent = ok
      ? `ลบข้อมูลผู้เข้าร่วมเรียบร้อยแล้ว (${snap.size} รายการ) และลบรายชื่อทีมงานแล้ว`
      : "ลบไม่สำเร็จ ลองรีเฟรชอีกครั้ง";
  } catch (err) {
    console.error(err);
    $("#gateText").textContent = "ลบไม่สำเร็จ: " + (err.message || err);
  }
}

fa.onAuthStateChanged(auth, async (user) => {
  if (ended()) {
    setStatus("", "งานจบแล้ว");
    const email = (user?.email || "").toLowerCase();
    if (user && user.emailVerified && await isAdminEmail(email)) { adminCleanup(); return; }
    showGate("งานจบแล้ว", "ข้อมูลผู้เข้าร่วมถูกปิดตั้งแต่ 20/12/2026 00:00 และถูกลบแล้ว หรือจะถูกลบทันทีเมื่อผู้ดูแลเข้าสู่ระบบ",
      { signIn: !user, signOut: !!user });
    return;
  }
  if (!user) {
    if (started) location.reload();
    setStatus("", "ยังไม่ได้เข้าสู่ระบบ");
    showGate("เข้าสู่ระบบ", "เวอร์ชันเดโมสำหรับพอร์ตโฟลิโอ · ข้อมูลทั้งหมดเป็นข้อมูลสมมติ · กดปุ่มด้านล่างเพื่อเข้าใช้ในฐานะทีมงานเดโม (ของจริงใช้ Google Sign-In + รายชื่ออีเมลที่อนุญาต)", { signIn: true });
    return;
  }
  myEmail = (user.email || "").toLowerCase();
  me = user.displayName || myEmail;
  isAdmin = user.emailVerified && await isAdminEmail(myEmail);
  setStatus("", "กำลังตรวจสอบสิทธิ์…");
  try {
    await fs.getDocs(fs.query(peopleCol, fs.limit(1)));
  } catch (err) {
    console.error(err);
    setStatus("error", "ไม่มีสิทธิ์");
    showGate("บัญชีนี้ยังไม่ได้รับอนุญาต",
      `${user.email} ยังไม่อยู่ในรายชื่อทีมงาน ขอให้ผู้ดูแลเพิ่มอีเมลนี้ แล้วลองใหม่`,
      { signOut: true });
    if (err.code !== "permission-denied") $("#gateMsg").textContent = "ตรวจสอบไม่ได้: " + (err.message || err);
    return;
  }
  hideGate();
  $("#whoami").textContent = me;
  $("#importLabel").hidden = !isAdmin;
  $("#exportBtn").hidden = false; // every approved staff member can export to their own Drive
  $("#staffTabBtn").hidden = !isAdmin;
  if (!started) { started = true; startLive(); if (isAdmin) startStaffAdmin(); }
});

// ---------- Staff list (admin only) ----------
let staffEmails = [];
function startStaffAdmin() {
  fs.onSnapshot(staffDoc, (snap) => {
    staffEmails = (snap.exists() && snap.data().emails) || [];
    renderStaff();
  }, (err) => { console.error(err); $("#staffMsg").textContent = "โหลดรายชื่อทีมงานไม่ได้"; });
}
function renderStaff() {
  const ul = $("#staffList");
  const rows = [myEmail, ...staffEmails.filter((e) => e !== myEmail)].map((email) => {
    const li = el("li");
    li.append(el("span", null, email));
    if (email === myEmail) li.append(el("span", "muted small", " ผู้ดูแล (คุณ)"));
    else {
      const b = el("button", "small-btn", "ลบสิทธิ์");
      b.type = "button";
      b.addEventListener("click", () => saveStaff(staffEmails.filter((e) => e !== email)));
      li.append(b);
    }
    return li;
  });
  ul.replaceChildren(...rows);
}
async function saveStaff(list) {
  $("#staffMsg").textContent = "";
  try { await fs.setDoc(staffDoc, { emails: list, expireAt: EXPIRE }); }
  catch (err) { console.error(err); $("#staffMsg").textContent = "บันทึกไม่สำเร็จ: " + (err.message || err); }
}
$("#staffForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = $("#staffEmail").value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { $("#staffMsg").textContent = "อีเมลไม่ถูกต้อง"; return; }
  if (email === myEmail || staffEmails.includes(email)) { $("#staffEmail").value = ""; return; }
  saveStaff([...staffEmails, email]);
  $("#staffEmail").value = "";
});

// ---------- Helpers ----------
const isWatch = (p) => !!(p.alcohol || p.watch);
const statusOf = (p) => (p.home ? "home" : p.leaving ? "leaving" : p.arrived ? "inside" : "not");
const fullName = (p) => [p.prefix, p.first, p.last].filter(Boolean).join(" ");
const time = (t) => (t ? new Date(t).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }) : "");
const lvClass = (lv) => (DRINK_LEVELS.includes(lv) ? "lv-" + lv : "lv-none");

// ---------- Filters ----------
const filters = { q: "", gender: "", status: "", levels: new Set(), watch: "", zone: "" };
const code = (p) => codeOf(p, isWatch);
function matches(p) {
  if (filters.gender && p.gender !== filters.gender) return false;
  if (filters.zone) {
    const z = zoneOf(p);
    if (filters.zone === "?" ? z.sure : String(z.zone) !== filters.zone) return false;
  }
  const st = statusOf(p);
  if (filters.status === "not" && st !== "not") return false;
  if (filters.status === "inside" && st !== "inside") return false;
  if (filters.status === "arrived" && !p.arrived) return false;
  if (filters.status === "leaving" && st !== "leaving") return false;
  if (filters.status === "home" && st !== "home") return false;
  if (filters.levels.size && !filters.levels.has(p.drink)) return false;
  if (filters.watch === "yes" && !isWatch(p)) return false;
  if (filters.watch === "no" && isWatch(p)) return false;
  if (filters.q) {
    const hay = [code(p), p.prefix, p.gender, p.first, p.last, p.nick, p.sid, p.drink, isWatch(p) ? "แพ้/เฝ้าระวัง" : "", ZONES[zoneOf(p).zone].short].map((x) => `${x ?? ""} ${window.__toEn?.(x) || ""}`).join(" ").toLowerCase();
    if (!filters.q.split(/\s+/).every((t) => hay.includes(t))) return false;
  }
  return true;
}

$("#search").addEventListener("input", (e) => { filters.q = e.target.value.trim().toLowerCase(); render(); });
$("#fGender").addEventListener("change", (e) => { filters.gender = e.target.value; render(); });
$("#fZone").addEventListener("change", (e) => { filters.zone = e.target.value; render(); });
$("#fStatus").addEventListener("change", (e) => { filters.status = e.target.value; render(); });
$("#drinkChips").addEventListener("click", (e) => {
  const b = e.target.closest("[data-level]"); if (!b) return;
  const lv = b.dataset.level;
  filters.levels.has(lv) ? filters.levels.delete(lv) : filters.levels.add(lv);
  b.setAttribute("aria-pressed", filters.levels.has(lv));
  $("#drinkChips").classList.toggle("some", filters.levels.size > 0);
  render();
});
$("#watchChips").addEventListener("click", (e) => {
  const b = e.target.closest("[data-watch]"); if (!b) return;
  filters.watch = b.dataset.watch;
  document.querySelectorAll("#watchChips [data-watch]").forEach((x) => x.setAttribute("aria-pressed", x === b));
  render();
});
$("#clearFilters").addEventListener("click", () => {
  Object.assign(filters, { q: "", gender: "", status: "", watch: "", zone: "" });
  filters.levels.clear();
  $("#search").value = ""; $("#fGender").value = ""; $("#fStatus").value = ""; $("#fZone").value = "";
  document.querySelectorAll("#drinkChips .chip").forEach((x) => x.setAttribute("aria-pressed", "false"));
  $("#drinkChips").classList.remove("some");
  document.querySelectorAll("#watchChips [data-watch]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.watch === ""));
  render();
});

// ---------- Tabs ----------
document.querySelector(".tabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]"); if (!b) return;
  document.querySelectorAll(".tabs [data-tab]").forEach((x) => x.setAttribute("aria-selected", x === b));
  for (const name of ["list", "charts", "staff", "guide"]) $("#tab-" + name).hidden = b.dataset.tab !== name;
  render();
  if (b.dataset.tab === "charts") replay($("#tab-charts"), "intro", 1500);
});
$("#chartsUseFilters").addEventListener("change", () => render());

// ---------- List rendering ----------
let people = [];
const listEl = $("#people");
const rows = new Map();

function makeRow(id) {
  const li = el("li", "person");
  li.dataset.id = id;
  li.innerHTML = `
    <div class="bar"></div>
    <div class="who">
      <div><span class="code" title="ID: แพ้/เฝ้าระวัง · ระดับการดื่ม · ที่พัก · เพศ · หมายเลข"></span> <span class="name"></span> <span class="nick"></span></div>
      <div class="sub"></div>
      <div class="tags"></div>
    </div>
    <div class="checks">
      <label class="check arrived"><input type="checkbox" data-field="arrived"><span>มาแล้ว</span><small></small></label>
      <label class="check leaving"><input type="checkbox" data-field="leaving"><span>กำลังกลับ</span><small></small></label>
      <label class="check home"><input type="checkbox" data-field="home"><span>กลับแล้ว</span><small></small></label>
    </div>
    <details class="more"><summary>ข้อมูลเพิ่มเติม</summary><dl class="info"></dl>
      <label class="watch-toggle"><input type="checkbox" data-field="watch"> <span>ทำเครื่องหมาย แพ้/เฝ้าระวัง ด้วยมือ</span></label>
      <label class="zone-pick">ที่พักสำหรับ ID
        <select data-zone>
          <option value="">อัตโนมัติ</option>
          <option value="1">1 · หอใน (KMITL)</option>
          <option value="2">2 · ใกล้ KMITL</option>
          <option value="3">3 · ไม่ใกล้</option>
        </select></label>
    </details>`;
  li.querySelector("details").addEventListener("toggle", (e) => { if (e.target.open) fillInfo(li, people.find((p) => p.id === id)); });
  return li;
}

function fillInfo(li, p) {
  if (!p) return;
  const dl = li.querySelector(".info");
  const z = zoneOf(p);
  const rowsInfo = [
    ["ID", `${code(p)} = ${isWatch(p) ? "แพ้/เฝ้าระวัง" : "ไม่แพ้"} · ${p.drink || "ไม่ระบุระดับ"} · ${ZONES[z.zone].label}${z.manual ? " (ทีมงานเลือก)" : z.sure ? "" : " (ยังไม่แน่ใจ)"} · ${p.gender || "ไม่ระบุเพศ"} · หมายเลข ${Number.isInteger(p.no) ? p.no : "รอผู้ดูแล"}`],
    ["เบอร์โทร", p.phone, "tel"],
    ["ผู้ปกครอง", p.parentPhone],
    ["กรุ๊ปเลือด", p.blood],
    ["แพ้แอลกอฮอล์", p.alcohol ? ("แพ้" + (p.alcoholDetail ? " – " + p.alcoholDetail : "")) : "ไม่แพ้"],
    ["โรคประจำตัว", p.disease],
    ["ยา/อาหารที่แพ้", p.drugFood],
    ["แพ้สิ่งอื่น", p.otherAllergy],
    ["ยาประจำ", p.meds],
    ["ที่พักคืนงาน", [p.stay, p.stayDetail].filter(Boolean).join(" – ")],
    ["รูมเมท", p.roommate],
    ["ข้อควรรู้ตอนไปส่ง", p.sendNote],
    ["เดินทางมาโดย", p.travel],
  ].filter(([, v]) => v);
  dl.replaceChildren(...rowsInfo.flatMap(([k, v, kind]) => {
    const dd = el("dd");
    const num = ""; // demo: fake numbers, no call links
    if (num) { const a = el("a", null, v); a.href = "tel:" + num; dd.append(a); } else dd.textContent = v;
    return [el("dt", null, k), dd];
  }));
  const zs = li.querySelector("[data-zone]");
  zs.value = [1, 2, 3].includes(p.zone) ? String(p.zone) : "";
  zs.options[0].textContent = `อัตโนมัติ (${autoLabel(p)})`;
  const w = li.querySelector('[data-field="watch"]');
  w.checked = !!p.watch;
  w.closest("label").querySelector("span").textContent = p.alcohol
    ? "แพ้แอลกอฮอล์ (จากแบบฟอร์ม) · ทำเครื่องหมายเฝ้าระวังเพิ่ม"
    : "ทำเครื่องหมาย แพ้/เฝ้าระวัง ด้วยมือ";
}

const autoLabel = (p) => { const a = zoneOf({ ...p, zone: null }); return `${a.zone} · ${ZONES[a.zone].short}${a.sure ? "" : "?"}`; };

// ---------- ID code: colored badge + guide ----------
const DRINK_OF = { R: "ดื่มมาก", Y: "ดื่มกลาง", G: "ดื่มน้อย", B: "ไม่ดื่ม", X: "ไม่ระบุระดับ" };
const WATCH_OF = { A: "แพ้/เฝ้าระวัง", N: "ไม่มีแพ้/เฝ้าระวัง" };
const GENDER_OF = { M: "ชาย", F: "หญิง", X: "ไม่ระบุเพศ" };
const ZONE_OF = { 1: "หอใน (KMITL)", 2: "ใกล้ KMITL", 3: "ไม่ใกล้" };
const DRINK_CLASS = { R: "lv-ดื่มมาก", Y: "lv-ดื่มกลาง", G: "lv-ดื่มน้อย", B: "lv-ไม่ดื่ม", X: "lv-none" };
function explainCode(cv) {
  const [head, num] = cv.split("-");
  const [w, d, z, g] = head;
  return `${cv} = ${WATCH_OF[w]} · ${DRINK_OF[d]} · ${ZONE_OF[z]} · ${GENDER_OF[g]} · หมายเลข ${num === "???" ? "(รอผู้ดูแล)" : Number(num)}`;
}
// Draws a code like AR1M-007 as colored pieces (text stays "AR1M-007" for search and copy).
function paintCode(node, cvOrPerson) {
  const cv = typeof cvOrPerson === "string" ? cvOrPerson : code(cvOrPerson);
  const [head, num] = cv.split("-");
  const [w, d, z, g] = head;
  node.replaceChildren(
    el("span", "c-w" + (w === "A" ? " on" : ""), w),
    el("span", "c-d " + DRINK_CLASS[d], d),
    el("span", "c-z z" + z, z),
    el("span", "c-g g" + g, g),
    el("span", "c-n", "-" + num),
  );
  node.title = explainCode(cv);
}
// The legend, used in the small guide above the list and in the manual tab.
function idLegend() {
  const box = el("div", "id-legend");
  const ex = el("div", "id-example");
  const big = el("span", "code big"); paintCode(big, "AR1M-007");
  ex.append(big);
  const parts = [
    ["1", "แพ้/เฝ้าระวัง", [["A", "แพ้แอลกอฮอล์ / เฝ้าระวัง → ดูแลพิเศษ", "c-w on"], ["N", "ไม่มี", "c-w"]]],
    ["2", "ระดับการดื่ม (สี)", [["R", "ดื่มมาก · แดง", "c-d lv-ดื่มมาก"], ["Y", "ดื่มกลาง · เหลือง", "c-d lv-ดื่มกลาง"], ["G", "ดื่มน้อย · เขียว", "c-d lv-ดื่มน้อย"], ["B", "ไม่ดื่ม · ฟ้า", "c-d lv-ไม่ดื่ม"], ["X", "ไม่ระบุ", "c-d lv-none"]]],
    ["3", "ที่พักคืนงาน", [["1", "หอใน KMITL", "c-z z1"], ["2", "ใกล้ KMITL (เกกีงาม / RNP / ฉลองกรุง 1)", "c-z z2"], ["3", "ไม่ใกล้ / บ้าน / คอนโด", "c-z z3"]]],
    ["4", "เพศ", [["M", "ชาย", "c-g gM"], ["F", "หญิง", "c-g gF"]]],
    ["5", "หมายเลขประจำตัว", [["-007", "เลขของคนนั้น ไม่เปลี่ยน แม้ข้อมูลอื่นเปลี่ยน", "c-n"]]],
  ];
  const grid = el("div", "id-parts");
  for (const [n, title, items] of parts) {
    const col = el("div", "id-part");
    col.append(el("b", null, `${n}. ${title}`));
    const ul = el("ul");
    for (const [k, text, cls] of items) {
      const li = el("li");
      const key = el("span", "code mini"); key.append(el("span", cls, k));
      li.append(key, el("span", null, text));
      ul.append(li);
    }
    col.append(ul);
    grid.append(col);
  }
  box.append(ex, el("p", "muted small", explainCode("AR1M-007")), grid,
    el("p", "muted small", "ค้นหาด้วย ID ได้ เช่น พิมพ์ AR (แพ้ + ดื่มมาก), 1M (หอใน ชาย) หรือ 007 · แตะค้างที่ ID ในรายชื่อเพื่อดูคำอธิบาย"));
  return box;
}
document.querySelectorAll("[data-id-legend]").forEach((n) => n.replaceChildren(idLegend()));
// Remember whether the small guide is open
const guideBox = $("#idGuide");
if (guideBox) {
  guideBox.open = localStorage.getItem("firstdrink-guide") !== "closed";
  guideBox.addEventListener("toggle", () => localStorage.setItem("firstdrink-guide", guideBox.open ? "open" : "closed"));
}
$("#openManual")?.addEventListener("click", () => document.querySelector('.tabs [data-tab="guide"]').click());

function updateRow(li, p) {
  const c = li.querySelector(".code");
  const cv = code(p);
  if (c.textContent !== cv) { const had = !!c.textContent; paintCode(c, p); if (had) replay(c, "bump"); }
  li.querySelector(".bar").className = "bar " + lvClass(p.drink);
  li.querySelector(".name").textContent = fullName(p) || "(ไม่มีชื่อ)";
  li.querySelector(".nick").textContent = p.nick ? `(${p.nick})` : "";
  li.querySelector(".sub").textContent = [p.sid, p.gender].filter(Boolean).join(" · ");
  const tags = li.querySelector(".tags");
  const t = [el("span", "tag " + lvClass(p.drink), p.drink || "ไม่ระบุ")];
  if (isWatch(p)) t.push(el("span", "tag watch", "แพ้/เฝ้าระวัง"));
  const z = zoneOf(p);
  t.push(el("span", "tag zone" + (z.sure ? "" : " unsure"), ZONES[z.zone].short + (z.sure ? "" : " · ตรวจสอบที่พัก")));
  tags.replaceChildren(...t);

  const prevSig = li.dataset.sig;
  for (const f of ["arrived", "leaving", "home"]) {
    const box = li.querySelector(`[data-field="${f}"]`);
    box.checked = !!p[f];
    const lab = box.closest("label");
    lab.classList.toggle("on", !!p[f]);
    if (lab.dataset.on === "0" && p[f]) { lab.classList.remove("pop"); void lab.offsetWidth; lab.classList.add("pop"); }
    lab.dataset.on = p[f] ? "1" : "0";
    lab.querySelector("small").textContent = p[f] ? `${time(p[f + "At"])} ${p[f + "By"] || ""}`.trim() : "";
  }
  li.classList.toggle("is-home", !!p.home);
  li.classList.toggle("is-leaving", !!p.leaving && !p.home);
  const sig = `${!!p.arrived}${!!p.leaving}${!!p.home}${!!p.watch}`;
  if (prevSig && prevSig !== sig) { li.classList.remove("flash"); void li.offsetWidth; li.classList.add("flash"); }
  li.dataset.sig = sig;
  if (li.querySelector("details").open) fillInfo(li, p);
}

function renderList(list) {
  const seen = new Set();
  list.forEach((p, i) => {
    seen.add(p.id);
    let li = rows.get(p.id);
    if (!li) { li = makeRow(p.id); rows.set(p.id, li); }
    updateRow(li, p);
    if (listEl.children[i] !== li) listEl.insertBefore(li, listEl.children[i] || null);
  });
  for (const [id, li] of rows) if (!seen.has(id)) li.remove();
  const empty = $("#empty");
  empty.hidden = list.length > 0;
  empty.textContent = people.length ? "ไม่พบคนที่ตรงกับการค้นหา/ตัวกรอง" : "ยังไม่มีรายชื่อ · กด “นำเข้า .xlsx” แล้วเลือกไฟล์คำตอบจาก Google Forms";
  $("#resultCount").textContent = people.length ? `แสดง ${list.length} จาก ${people.length} คน` : "";
}

const motionOK = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
// Restarts a one-off CSS animation class on an element.
function replay(node, cls, ms) {
  node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls);
  if (ms) { clearTimeout(node["_t" + cls]); node["_t" + cls] = setTimeout(() => node.classList.remove(cls), ms); }
}

// Sets a number at the top. It counts up when the list first fills in,
// and bounces when it changes later.
function setCount(sel, n) {
  const b = $(sel);
  const s = String(n);
  const target = b.dataset.value ?? b.textContent;
  if (target === s) return;
  const from = Number(target) || 0;
  b.dataset.value = s;
  cancelAnimationFrame(b._raf);
  if (from === 0 && n > 0 && motionOK()) {
    const start = performance.now(), dur = 700;
    const step = (now) => {
      const k = Math.min(1, (now - start) / dur);
      b.textContent = String(Math.round(n * (1 - Math.pow(1 - k, 3))));
      if (k < 1) b._raf = requestAnimationFrame(step);
    };
    b._raf = requestAnimationFrame(step);
  } else {
    b.textContent = s;
    if (b.dataset.ready) replay(b, "bump");
  }
  b.dataset.ready = "1";
}

// A short burst of confetti, e.g. when everyone has arrived.
function celebrate() {
  if (!motionOK()) return;
  const box = el("div", "confetti");
  box.setAttribute("aria-hidden", "true");
  const colors = [css("--red"), css("--yellow"), css("--green"), css("--blue"), css("--accent")];
  for (let i = 0; i < 60; i++) {
    const c = el("i");
    c.style.left = Math.random() * 100 + "vw";
    c.style.background = colors[i % colors.length];
    c.style.setProperty("--x", (Math.random() * 160 - 80).toFixed(0) + "px");
    c.style.setProperty("--r", (Math.random() * 720 - 360).toFixed(0) + "deg");
    c.style.animationDelay = (Math.random() * 0.4).toFixed(2) + "s";
    c.style.animationDuration = (1.6 + Math.random() * 1.2).toFixed(2) + "s";
    box.append(c);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 3500);
}
let lastArrived = null;

function renderStats() {
  const arrived = people.filter((p) => p.arrived).length;
  const home = people.filter((p) => p.home).length;
  setCount("#stTotal", people.length);
  setCount("#stArrived", arrived);
  setCount("#stInside", people.filter((p) => statusOf(p) === "inside").length);
  setCount("#stLeaving", people.filter((p) => statusOf(p) === "leaving").length);
  setCount("#stHome", home);
  setCount("#stNot", people.filter((p) => statusOf(p) === "not").length);
  $("#stMeter").style.width = people.length ? (arrived / people.length) * 100 + "%" : "0";
  const all = people.length > 0 && arrived === people.length;
  $("#stMeter").classList.toggle("full", all);
  if (all && lastArrived !== null && lastArrived < people.length) celebrate();
  lastArrived = people.length ? arrived : null;
}

// ---------- Pie charts (plain SVG) ----------
const SVGNS = "http://www.w3.org/2000/svg";
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function pie(fig, title, segs) {
  const total = segs.reduce((s, x) => s + x.value, 0);
  const svg = document.createElementNS(SVGNS, "svg");
  svg.setAttribute("viewBox", "-1.05 -1.05 2.1 2.1");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", title);
  const shown = segs.filter((s) => s.value > 0);
  if (!total) {
    const c = document.createElementNS(SVGNS, "circle");
    c.setAttribute("r", "1"); c.setAttribute("fill", css("--line"));
    svg.append(c);
  } else if (shown.length === 1) {
    const c = document.createElementNS(SVGNS, "circle");
    c.setAttribute("r", "1"); c.setAttribute("fill", shown[0].color);
    if (shown[0].white) c.setAttribute("class", "white-slice");
    svg.append(c);
  } else {
    let a = -Math.PI / 2;
    for (const s of shown) {
      const b = a + (s.value / total) * Math.PI * 2;
      const path = document.createElementNS(SVGNS, "path");
      const large = b - a > Math.PI ? 1 : 0;
      path.setAttribute("d", `M0 0 L${Math.cos(a)} ${Math.sin(a)} A1 1 0 ${large} 1 ${Math.cos(b)} ${Math.sin(b)} Z`);
      path.setAttribute("fill", s.color);
      if (s.white) path.setAttribute("class", "white-slice");
      const tip = document.createElementNS(SVGNS, "title");
      tip.textContent = `${s.label}: ${s.value}`;
      path.append(tip);
      svg.append(path);
      a = b;
    }
  }
  const legend = el("ul", "legend");
  for (const s of segs) {
    const li = el("li");
    const sw = el("span", "sw"); sw.style.background = s.color;
    if (s.white) sw.style.borderColor = "#1d1d1b";
    const pct = total ? Math.round((s.value / total) * 100) : 0;
    li.append(sw, el("span", null, s.label), el("span", "n", `${s.value} คน · ${pct}%`));
    legend.append(li);
  }
  fig.replaceChildren(el("h3", null, `${title} (${total} คน)`), svg, legend);
}

function renderCharts(list) {
  const count = (f) => list.filter(f).length;
  const drinkSegs = [
    { label: "ดื่มมาก", value: count((p) => p.drink === "ดื่มมาก"), color: css("--red") },
    { label: "ดื่มกลาง", value: count((p) => p.drink === "ดื่มกลาง"), color: css("--yellow") },
    { label: "ดื่มน้อย", value: count((p) => p.drink === "ดื่มน้อย"), color: css("--green") },
    { label: "ไม่ดื่ม", value: count((p) => p.drink === "ไม่ดื่ม"), color: css("--blue") },
  ];
  const unknown = count((p) => !DRINK_LEVELS.includes(p.drink));
  if (unknown) drinkSegs.push({ label: "ไม่ระบุ", value: unknown, color: css("--none") });
  pie($("#chDrink"), "ระดับการดื่ม", drinkSegs);
  pie($("#chWatch"), "แพ้/เฝ้าระวัง", [
    { label: "แพ้/เฝ้าระวัง", value: count(isWatch), color: "#ffffff", white: true },
    { label: "ไม่มี", value: count((p) => !isWatch(p)), color: css("--none") },
  ]);
  pie($("#chStatus"), "สถานะ", [
    { label: "ยังไม่มา", value: count((p) => statusOf(p) === "not"), color: css("--none") },
    { label: "อยู่ในงาน", value: count((p) => statusOf(p) === "inside"), color: "#2f9e8f" },
    { label: "กำลังกลับ", value: count((p) => statusOf(p) === "leaving"), color: "#e08a2c" },
    { label: "กลับแล้ว", value: count((p) => statusOf(p) === "home"), color: "#55534c" },
  ]);
  const gSegs = [
    { label: "ชาย", value: count((p) => p.gender === "ชาย"), color: "#7c66dc" },
    { label: "หญิง", value: count((p) => p.gender === "หญิง"), color: "#e06bb0" },
  ];
  const gUnknown = count((p) => !p.gender);
  if (gUnknown) gSegs.push({ label: "ไม่ระบุ", value: gUnknown, color: css("--none") });
  pie($("#chGender"), "เพศ", gSegs);
}

function render() {
  const key = (p) => p.first || p.nick || "\uffff";
  const sorted = [...people].sort((a, b) => key(a).localeCompare(key(b), "th"));
  const filtered = sorted.filter(matches);
  renderStats();
  if (!$("#tab-list").hidden) renderList(filtered);
  if (!$("#tab-charts").hidden) renderCharts($("#chartsUseFilters").checked ? filtered : sorted);
}

// ---------- Live data ----------
function startLive() {
  let fixing = false, numbering = false;
  banner("เดโม: ข้อมูลสมมติ เก็บในเบราว์เซอร์นี้เท่านั้น · เปิดหน้านี้ 2 แท็บ แล้วลองติ๊ก จะเห็นอัปเดตพร้อมกันแบบเรียลไทม์");
  store.subscribePeople((list, fromCache) => {
    people = list;
    setStatus(fromCache ? "offline" : "live", fromCache ? "ออฟไลน์ · จะซิงก์เมื่อกลับมาออนไลน์" : "ออนไลน์ · ทุกคนเห็นการเปลี่ยนแปลงทันที");
    if (!fromCache && !list.length) banner(isAdmin ? "ยังไม่มีรายชื่อ · กด “นำเข้า .xlsx” แล้วเลือกไฟล์คำตอบจาก Google Forms" : "ยังไม่มีรายชื่อ · รอผู้ดูแลนำเข้าข้อมูล");
    const missing = list.filter((p) => !p.expireAt).map((p) => p.id);
    if (!fromCache && missing.length && !fixing) {
      fixing = true;
      store.addExpiry(missing).catch((err) => console.error(err)).finally(() => { fixing = false; });
    }
    const unnumbered = list.filter((p) => !Number.isInteger(p.no));
    if (isAdmin && !fromCache && unnumbered.length && !numbering) {
      numbering = true;
      let next = Math.max(0, ...list.map((p) => (Number.isInteger(p.no) ? p.no : 0))) + 1;
      const key = (p) => p.first || p.nick || "\uffff";
      const pairs = unnumbered.sort((a, b) => key(a).localeCompare(key(b), "th")).map((p) => [p.id, next++]);
      store.assignNumbers(pairs).catch((err) => { console.error(err); banner("ให้หมายเลข ID ไม่สำเร็จ: " + (err.message || err)); })
        .finally(() => { numbering = false; });
    }
    render();
  }, (err) => {
    console.error(err);
    setStatus("error", "เข้าถึงฐานข้อมูลไม่ได้");
    banner(err && err.code === "permission-denied"
      ? "ไม่มีสิทธิ์เข้าถึง (อาจถูกลบสิทธิ์ หรือเลยกำหนดลบข้อมูลแล้ว)"
      : "การเชื่อมต่อขาด ตรวจสอบอินเทอร์เน็ตแล้วรีเฟรช");
  });
}

// At the delete time, a page that is still open deletes every record it knows about.
function scheduleDeletion() {
  if (ended()) return; // opened after the cutoff: the sign-in handler takes care of it
  const wait = DELETE_AT - Date.now() + 2000;
  if (wait > 2 ** 31 - 1) { setTimeout(scheduleDeletion, 2 ** 31 - 1); return; }
  setTimeout(async () => {
    if (!started) { location.reload(); return; } // nobody signed in on this page
    const ids = people.map((p) => p.id);
    people = [];
    render();
    showGate("งานจบแล้ว", "กำลังลบข้อมูลผู้เข้าร่วมทั้งหมด…");
    const ok = ids.length ? await store.deleteIds(ids) : true;
    $("#gateText").textContent = ok
      ? "ข้อมูลผู้เข้าร่วมถูกลบเรียบร้อยแล้ว"
      : "ข้อมูลถูกปิดแล้ว และจะถูกลบเมื่อผู้ดูแลเข้าสู่ระบบ";
  }, Math.max(wait, 0));
}
scheduleDeletion();

// ---------- Actions ----------
function guard(p) { Promise.resolve(p).catch((err) => { console.error(err); alert("บันทึกไม่สำเร็จ: " + (err.message || err)); render(); }); }

listEl.addEventListener("change", (e) => {
  const zs = e.target.closest("select[data-zone]");
  if (zs) {
    const id = zs.closest(".person").dataset.id;
    guard(store.setFields(id, { zone: zs.value ? Number(zs.value) : fs.deleteField() }));
    return;
  }
  const box = e.target.closest("input[data-field]");
  if (!box) return;
  const id = box.closest(".person").dataset.id;
  const p = people.find((x) => x.id === id);
  if (!p) return;
  const v = box.checked;
  const now = Date.now();
  const patch = {};
  if (box.dataset.field === "arrived") {
    Object.assign(patch, { arrived: v, arrivedBy: me, arrivedAt: now });
    if (!v && p.leaving) Object.assign(patch, { leaving: false, leavingBy: me, leavingAt: now });
    if (!v && p.home) Object.assign(patch, { home: false, homeBy: me, homeAt: now });
  } else if (box.dataset.field === "leaving") {
    Object.assign(patch, { leaving: v, leavingBy: me, leavingAt: now });
    if (v && !p.arrived) Object.assign(patch, { arrived: true, arrivedBy: me, arrivedAt: now });
  } else if (box.dataset.field === "home") {
    Object.assign(patch, { home: v, homeBy: me, homeAt: now });
    if (v && !p.arrived) Object.assign(patch, { arrived: true, arrivedBy: me, arrivedAt: now });
  } else if (box.dataset.field === "watch") {
    Object.assign(patch, { watch: v, watchBy: me });
  }
  guard(store.setFields(id, patch));
});

$("#importFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file || !isAdmin) return;
  try {
    const list = await parseResponses(await file.arrayBuffer());
    if (!list.length) { alert("ไม่พบรายชื่อในไฟล์"); return; }
    const existing = new Set(people.map((p) => p.id));
    const added = list.filter((p) => !existing.has(p.id)).length;
    if (!confirm(`พบ ${list.length} คน (ใหม่ ${added} คน, อัปเดต ${list.length - added} คน)\nการเช็คชื่อ มาแล้ว/กลับแล้ว ที่ทำไว้จะไม่หาย\n\nนำเข้าเลยไหม?`)) return;
    await store.importPeople(list);
    alert(`นำเข้าเรียบร้อย ${list.length} คน`);
  } catch (err) {
    console.error(err);
    alert("นำเข้าไม่สำเร็จ: " + (err.message || err));
  }
});

// ---------- Export to Google Sheets (any approved staff) ----------
// Asks Google once for permission to create files in the signed-in person's own Drive ("drive.file": this page can
// only see the files it made). The token lasts about an hour.
let sheetsToken = null;
async function getSheetsToken() {
  if (sheetsToken && sheetsToken.exp > Date.now()) return sheetsToken.value;
  const p = new fa.GoogleAuthProvider();
  p.addScope("https://www.googleapis.com/auth/drive.file");
  p.setCustomParameters({ login_hint: myEmail });
  const result = await fa.reauthenticateWithPopup(auth.currentUser, p);
  const value = fa.GoogleAuthProvider.credentialFromResult(result)?.accessToken;
  if (!value) throw new Error("Google ไม่ได้ให้สิทธิ์เขียน Google Sheet");
  sheetsToken = { value, exp: Date.now() + 50 * 60 * 1000 };
  return value;
}

$("#exportBtn").addEventListener("click", async () => {
  if (!myEmail) return;
  const btn = $("#exportBtn");
  if (!people.length) { banner("ยังไม่มีข้อมูลให้ส่งออก"); return; }
  btn.disabled = true;
  btn.classList.add("busy");
  btn.textContent = "กำลังส่งออก…";
  try {
    const token = await getSheetsToken();
    const key = (p) => p.first || p.nick || "\uffff";
    const list = [...people].sort((a, b) => key(a).localeCompare(key(b), "th"));
    let out;
    try {
      out = await exportToSheet(token, list, { exportedBy: me || myEmail, owner: myEmail, isWatch, code, zoneText: (p) => ZONES[zoneOf(p).zone].label });
    } catch (err) {
      if (err.status !== 401) throw err;
      sheetsToken = null; // token expired: ask again once
      out = await exportToSheet(await getSheetsToken(), list, { exportedBy: me || myEmail, owner: myEmail, isWatch, code, zoneText: (p) => ZONES[zoneOf(p).zone].label });
    }
    const b = $("#banner");
    b.textContent = `เดโม: ดาวน์โหลดไฟล์ CSV แล้ว (${list.length} คน) · ของจริงจะสร้าง/อัปเดต Google Sheet ใน Drive ของทีมงาน · `;
    const a = el("a", "", "ดาวน์โหลดอีกครั้ง");
    a.href = out.url; a.target = "_blank"; a.rel = "noopener";
    b.append(a);
    b.hidden = false;
  } catch (err) {
    console.error(err);
    const msg = err.code === "auth/popup-blocked" ? "เบราว์เซอร์บล็อกหน้าต่างขอสิทธิ์ · อนุญาตป๊อปอัปแล้วลองใหม่"
      : err.code === "auth/user-mismatch" ? "ต้องเลือกบัญชีเดียวกับที่เข้าสู่ระบบอยู่"
      : (err.code === "auth/popup-closed-by-user" || err.code === "auth/cancelled-popup-request") ? "ยกเลิกการส่งออก"
      : "ส่งออกไม่สำเร็จ: " + (err.message || err);
    banner(msg);
  } finally {
    btn.disabled = false;
    btn.classList.remove("busy");
    btn.textContent = "ส่งออก Google Sheet";
  }
});

$("#shareBtn").addEventListener("click", async () => {
  const link = location.origin + location.pathname;
  try { await navigator.clipboard.writeText(link); $("#shareBtn").textContent = "คัดลอกแล้ว!"; }
  catch { prompt("คัดลอกลิงก์นี้ส่งให้ทีมงาน:", link); }
  setTimeout(() => ($("#shareBtn").textContent = "คัดลอกลิงก์"), 2000);
});

setInterval(render, 60000);

// ---------- Portfolio demo ----------
$("#resetDemo")?.addEventListener("click", () => {
  if (confirm("รีเซ็ตข้อมูลเดโมกลับเป็นค่าเริ่มต้น?")) { resetDemo(); banner("รีเซ็ตข้อมูลเดโมแล้ว"); }
});
