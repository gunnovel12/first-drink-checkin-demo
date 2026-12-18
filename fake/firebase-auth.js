// Portfolio demo: stands in for Firebase Auth. "Signing in" makes a demo staff account in this tab.
const KEY = "firstdrink-demo-user";
export const DEMO_USER = { email: "demo@first-drink.example", displayName: "Demo staff", emailVerified: true, uid: "demo" };

const auth = { currentUser: null, listeners: new Set() };
auth.currentUser = sessionStorage.getItem(KEY) ? DEMO_USER : null;
const fire = () => auth.listeners.forEach((cb) => cb(auth.currentUser));

export function getAuth() { return auth; }
export function onAuthStateChanged(a, cb) {
  a.listeners.add(cb);
  setTimeout(() => cb(a.currentUser), 0);
  return () => a.listeners.delete(cb);
}
export async function signInWithPopup(a) {
  sessionStorage.setItem(KEY, "1");
  a.currentUser = DEMO_USER;
  fire();
  return { user: DEMO_USER };
}
export const signInWithRedirect = signInWithPopup;
export async function getRedirectResult() { return null; }
export async function signOut(a) { sessionStorage.removeItem(KEY); a.currentUser = null; fire(); }
export async function reauthenticateWithPopup(user) { return { user }; }
export class GoogleAuthProvider {
  addScope() {}
  setCustomParameters() {}
  static credentialFromResult() { return { accessToken: "demo-token" }; }
}
