// Stand-in for `firebase/auth` in the demo build. Any sign-in works; nothing is sent anywhere.
export const KEY = 'demo-admin';
const ADMIN = { uid: 'demo-admin', email: 'admin@example.com' };
const listeners = new Set();
const current = () => (sessionStorage.getItem(KEY) ? ADMIN : null);
const notify = () => Promise.all([...listeners].map(listener => listener(current())));

export const getAuth = () => ({});

export function onAuthStateChanged(_auth, listener) {
  listeners.add(listener);
  queueMicrotask(() => listener(current()));
  return () => listeners.delete(listener);
}

// Waits for the app's admin check, so the redirect to /admin is not bounced back to login.
export async function signInWithEmailAndPassword() {
  sessionStorage.setItem(KEY, '1');
  await notify();
  return { user: ADMIN };
}

export async function signOut() {
  sessionStorage.removeItem(KEY);
  await notify();
}
