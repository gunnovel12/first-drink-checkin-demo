// Portfolio demo: a tiny stand-in for Cloud Firestore.
// Data lives in this browser's localStorage, and every open tab of the demo stays in sync
// (BroadcastChannel), so "real-time between devices" can be shown by opening two tabs.
import { SEED } from "./seed.js";

const KEY = "firstdrink-demo-db-v1";
const chan = "BroadcastChannel" in self ? new BroadcastChannel("firstdrink-demo") : null;
const DELETE = Symbol("deleteField");

const enc = (v) => (v instanceof Timestamp ? { __ts: v.toMillis() } : v);
const dec = (v) => (v && typeof v === "object" && "__ts" in v ? Timestamp.fromMillis(v.__ts) : v);
const clone = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, dec(v)]));

function load() {
  const raw = localStorage.getItem(KEY);
  if (raw) { try { return JSON.parse(raw); } catch { /* fall through to seed */ } }
  const db = {};
  for (const p of SEED) {
    const { id, ...data } = p;
    db[`boards/demo/people/${id}`] = data;
  }
  db["config/staff"] = { emails: ["friend@first-drink.example"] };
  return db;
}
let data = load();
const listeners = new Set();
function save(broadcast = true) {
  localStorage.setItem(KEY, JSON.stringify(data));
  if (broadcast && chan) chan.postMessage("changed");
  listeners.forEach((l) => l());
}
chan?.addEventListener("message", () => { data = load(); listeners.forEach((l) => l()); });
addEventListener("storage", (e) => { if (e.key === KEY) { data = load(); listeners.forEach((l) => l()); } });

/** Puts the made-up demo list back the way it started. */
export function resetDemo() { localStorage.removeItem(KEY); data = load(); save(); }

export class Timestamp {
  constructor(ms) { this.ms = ms; }
  static fromMillis(ms) { return new Timestamp(ms); }
  toMillis() { return this.ms; }
  toJSON() { return { __ts: this.ms }; }
}
export const deleteField = () => DELETE;
export function getFirestore() { return { demo: true }; }

// The board id is replaced with "demo" so nothing from the real project is used.
const norm = (segs) => segs.map((s, i) => (i === 1 && segs[0] === "boards" ? "demo" : s)).join("/");
export function collection(_db, ...segs) { return { kind: "col", path: norm(segs) }; }
export function doc(parent, ...segs) {
  const path = parent.kind === "col" ? `${parent.path}/${segs[0]}` : norm(segs);
  return { kind: "doc", path, id: path.split("/").pop() };
}
export const query = (col) => col;
export const limit = () => null;

function colDocs(path) {
  const pre = path + "/";
  return Object.keys(data)
    .filter((k) => k.startsWith(pre) && !k.slice(pre.length).includes("/"))
    .map((k) => ({ id: k.slice(pre.length), data: () => clone(data[k]), exists: () => true }));
}
function snapOf(ref) {
  if (ref.kind === "col") {
    const docs = colDocs(ref.path);
    return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } };
  }
  const d = data[ref.path];
  return { id: ref.id, exists: () => !!d, data: () => (d ? clone(d) : undefined), metadata: { fromCache: false } };
}
export async function getDocs(ref) { return snapOf(ref); }
export const getDocsFromServer = getDocs;
export async function getDoc(ref) { return snapOf(ref); }

export function onSnapshot(ref, a, b, c) {
  const [cb, onErr] = typeof a === "function" ? [a, b] : [b, c];
  const run = () => { try { cb(snapOf(ref)); } catch (e) { onErr?.(e); } };
  listeners.add(run);
  setTimeout(run, 150); // a short pause, like a real network
  return () => listeners.delete(run);
}

function write(path, patch, { merge = true, mustExist = false } = {}) {
  if (mustExist && !data[path]) { const e = new Error("No document to update"); e.code = "not-found"; throw e; }
  const next = merge ? { ...(data[path] || {}) } : {};
  for (const [k, v] of Object.entries(patch)) { if (v === DELETE) delete next[k]; else next[k] = enc(v); }
  data[path] = next;
}
export async function setDoc(ref, value, opts = {}) { write(ref.path, value, { merge: !!opts.merge }); save(); }
export async function updateDoc(ref, patch) { write(ref.path, patch, { mustExist: true }); save(); }
export async function deleteDoc(ref) { delete data[ref.path]; save(); }
export function writeBatch() {
  const ops = [];
  return {
    set(ref, v, o = {}) { ops.push(() => write(ref.path, v, { merge: !!o.merge })); },
    update(ref, v) { ops.push(() => write(ref.path, v, { mustExist: true })); },
    delete(ref) { ops.push(() => { delete data[ref.path]; }); },
    async commit() { ops.forEach((f) => f()); save(); },
  };
}
