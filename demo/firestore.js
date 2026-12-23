// Stand-in for `firebase/firestore` in the demo build. Implements only what the app
// calls, and keeps data in sessionStorage so it survives full page reloads.
import { createSeed } from './seed';

const KEY = 'demo-db';
const listeners = new Set();
let data = JSON.parse(sessionStorage.getItem(KEY) || 'null') || createSeed();
save();

function save() {
  sessionStorage.setItem(KEY, JSON.stringify(data));
}

function toStored(value) {
  if (value instanceof Date) return { seconds: value.getTime() / 1000, nanoseconds: 0 };
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toStored(v)]));
  }
  return value;
}

function commit(change) {
  change();
  save();
  listeners.forEach(emit => queueMicrotask(emit));
}

const snapshotOfDoc = (ref) => {
  const found = data[ref.path]?.[ref.id];
  return { id: ref.id, exists: () => found !== undefined, data: () => structuredClone(found) };
};

function run({ path, clauses = [] }) {
  let rows = Object.entries(data[path] || {});
  for (const { type, field, value, direction } of clauses) {
    if (type === 'where') {
      rows = rows.filter(([, row]) => row[field] === value);
    } else {
      const key = (row) => row[field]?.seconds ?? row[field];
      const sign = direction === 'desc' ? -1 : 1;
      // Like Firestore, ordering by a field drops documents that do not have it.
      rows = rows.filter(([, row]) => row[field] !== undefined)
        .sort(([, a], [, b]) => (key(a) > key(b) ? sign : key(a) < key(b) ? -sign : 0));
    }
  }
  return { docs: rows.map(([id, row]) => ({ id, data: () => structuredClone(row) })) };
}

export const getFirestore = () => ({});
export const collection = (_db, path) => ({ path });
export const doc = (_db, path, id) => ({ path, id });
export const query = (ref, ...clauses) => ({ path: ref.path, clauses });
export const orderBy = (field, direction = 'asc') => ({ type: 'orderBy', field, direction });
export const serverTimestamp = () => new Date();

export function where(field, operator, value) {
  if (operator !== '==') throw new Error('Demo database only supports "==" filters');
  return { type: 'where', field, value };
}

export const getDoc = async (ref) => snapshotOfDoc(ref);
export const getDocs = async (ref) => run(ref);

export function onSnapshot(ref, callback) {
  const emit = () => { if (listeners.has(emit)) callback(run(ref)); };
  listeners.add(emit);
  queueMicrotask(emit);
  return () => listeners.delete(emit);
}

export async function addDoc(ref, value) {
  const id = crypto.randomUUID();
  commit(() => { (data[ref.path] ||= {})[id] = toStored(value); });
  return { id, path: ref.path };
}

export async function updateDoc(ref, value) {
  if (!data[ref.path]?.[ref.id]) throw new Error('No document to update: ' + ref.path + '/' + ref.id);
  commit(() => { Object.assign(data[ref.path][ref.id], toStored(value)); });
}

export async function deleteDoc(ref) {
  commit(() => { delete data[ref.path]?.[ref.id]; });
}
