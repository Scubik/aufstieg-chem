import { getApps, initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signOut, type User } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';
import { app, auth, db } from '../firebase';

const preference = 'aufstieg_optional_stats_v1';
const visitKey = 'aufstieg_visit_v1';
const guestKey = 'aufstieg_guest_visit';
const hour = 3600000;
const idleLimit = 30 * 60000;
const change = 'aufstieg-consent';
let fallback = '';
export function choice() {
  try { return localStorage.getItem(preference) || fallback; } catch { return fallback; }
}
export function choose(value: 'yes' | 'no') {
  fallback = value;
  try { localStorage.setItem(preference, value); } catch { /* use memory */ }
  window.dispatchEvent(new Event(change));
}
export function watchChoice(fn: () => void) {
  const receive = (e: StorageEvent) => { if (!e.key || e.key === preference) fn(); };
  window.addEventListener(change, fn);
  window.addEventListener('storage', receive);
  return () => {
    window.removeEventListener(change, fn);
    window.removeEventListener('storage', receive);
  };
}

// A permission probe for phased rollout. No visitor record is written here.
export async function reportingReady() {
  if (!db) return false;
  try {
    const status = await getDocFromServer(doc(db, 'reporting', 'status'));
    return status.data()?.enabled !== false;
  } catch { return false; }
}

export type Audience = 'guest' | 'member';
export type TrafficRow = {
  uid: string; audience: Audience; visit: string; seen: number; seconds: number;
  organic: number; inorganic: number; solved: number; pdf: number; converted: boolean;
  chains: Record<string, number>; elements: Record<string, number>;
};
type Action = 'organic' | 'inorganic' | 'solved' | 'pdf' | 'element';
let collect: ((action: Action, label?: string) => void) | undefined;
export function track(action: Action, label?: string) { collect?.(action, label); }

function guestApp() {
  return getApps().find(a => a.name === 'visitor') ?? initializeApp(app!.options, 'visitor');
}

let pending: Promise<User> | undefined;
async function guestIdentity() {
  const guest = getAuth(guestApp());
  await guest.authStateReady();
  if (guest.currentUser) return guest.currentUser;
  if (choice() !== 'yes') throw new Error('No consent');
  return (await signInAnonymously(guest)).user;
}
function saved(key: string) {
  try { return JSON.parse(sessionStorage.getItem(key) || 'null'); } catch { return null; }
}
function remember(key: string, value: unknown) {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch { /* private browsing */ }
}
function cleanUpGuest() {
  remember(visitKey, null);
  remember(guestKey, null);
  const a = getApps().find(x => x.name === 'visitor');
  if (a) void signOut(getAuth(a)).catch(() => {});
}

// The guest document receives only a flag, never the Google account identifier.
async function markRegistration(user: User) {
  const previous = saved(guestKey);
  remember(guestKey, null);
  const created = Date.parse(user.metadata.creationTime || '');
  const signedIn = Date.parse(user.metadata.lastSignInTime || '');
  if (!previous || !Number.isFinite(created) || !Number.isFinite(signedIn) ||
      Math.abs(created - signedIn) > 1000 || created < previous.start - 1000 ||
      Math.abs(Date.now() - created) > 120000) return;
  const guest = guestApp();
  const identity = getAuth(guest);
  await identity.authStateReady();
  if (identity.currentUser?.uid !== previous.uid || choice() !== 'yes') return;
  await setDoc(doc(getFirestore(guest), 'visits', previous.id), { converted: true }, { merge: true });
}

function startVisit(store: Firestore, uid: string, audience: Audience) {
  let last = Date.now();
  let activeAt = last;
  let previous = saved(visitKey);
  let row: TrafficRow;
  let id = '';
  let bucket = -1;
  let lastSent = 0;
  let elapsed = 0;
  let dirty = false;
  let debounce = 0;
  const visible = () => document.visibilityState === 'visible';
  const save = () => {
    if (!dirty || !row || choice() !== 'yes') return;
    dirty = false;
    lastSent = Date.now();
    const { seen, converted, ...metrics } = row;
    const target = id;
    // Absolute snapshots prevent retrying a request from doubling counts.
    void setDoc(doc(store, 'visits', id), { ...metrics, chains: JSON.stringify(row.chains), elements: JSON.stringify(row.elements), seen: serverTimestamp() }, { merge: true })
      .catch(() => { if (id === target) dirty = true; });
  };
  function tick(event = false) {
    const now = Date.now();
    const gap = now - activeAt;
    if (event) activeAt = now;
    if (!event && (!visible() || gap > 90000)) { save(); last = now; return; }
    if (!id || Math.floor(now / hour) !== bucket || gap >= idleLimit) {
      save();
      const resume = gap < idleLimit && previous?.uid === uid && now - previous.last < idleLimit;
      const visit = resume ? previous.visit : crypto.randomUUID();
      previous = { uid, visit, start: resume ? previous.start : now, last: now };
      bucket = Math.floor(now / hour);
      id = crypto.randomUUID();
      elapsed = 0;
      row = { uid, visit, audience, seen: now, seconds: 0, organic: 0, inorganic: 0,
        solved: 0, pdf: 0, converted: false, chains: {}, elements: {} };
      if (audience === 'guest') remember(guestKey, { uid, id, start: previous.start });
      dirty = true;
      lastSent = 0;
    } else if (gap <= 90000 && visible()) {
      elapsed += Math.max(0, Math.min(15000, now - last));
      row.seconds = Math.min(3600, Math.floor(elapsed / 1000));
      dirty = true;
    }
    last = now;
    previous.last = now;
    remember(visitKey, previous);
    if (now - lastSent >= 60000) save();
  }
  collect = (action, label) => {
    if (choice() !== 'yes' || !visible()) return;
    tick(true);
    if (action !== 'element') row[action]++;
    if (label && (action === 'organic' || action === 'inorganic' || action === 'element')) {
      const map = action === 'element' ? row.elements : row.chains;
      const key = (action === 'element' ? '' : action === 'organic' ? 'Орг. · ' : 'Неорг. · ') + label.slice(0, 100);
      if (Object.prototype.hasOwnProperty.call(map, key) || Object.keys(map).length < 250) map[key] = (map[key] || 0) + 1;
    }
    dirty = true;
    clearTimeout(debounce);
    debounce = window.setTimeout(save, 1500);
  };
  const activity = () => { if (visible()) tick(true); };
  const visibility = () => {
    if (visible()) { last = Date.now(); activity(); }
    else {
      const now = Date.now();
      if (row && now - activeAt <= 90000) {
        elapsed += Math.max(0, Math.min(10000, now - last));
        row.seconds = Math.min(3600, Math.floor(elapsed / 1000));
        dirty = true;
      }
      save();
      last = now;
    }
  };
  const interval = window.setInterval(() => tick(), 10000);
  const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
  events.forEach(name => window.addEventListener(name, activity, { passive: true }));
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', save);
  if (visible()) tick();
  return () => {
    clearInterval(interval);
    clearTimeout(debounce);
    events.forEach(name => window.removeEventListener(name, activity));
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pagehide', save);
    collect = undefined;
    save();
  };
}

export function startReporting(user: User | null) {
  if (!app || !db || !auth || choice() !== 'yes') {
    if (choice() === 'no') cleanUpGuest();
    return;
  }
  let stopped = false;
  let end: (() => void) | undefined;
  async function connect() {
    if (user) {
      void markRegistration(user).catch(() => {});
      end = startVisit(db!, user.uid, 'member');
    } else {
      pending ??= guestIdentity().finally(() => { pending = undefined; });
      const guest = await pending;
      if (choice() !== 'yes') { cleanUpGuest(); return; }
      if (!stopped && !auth?.currentUser) end = startVisit(getFirestore(guestApp()), guest.uid, 'guest');
    }
  }
  const timer = window.setTimeout(() => { void connect().catch(() => {}); }, 0);
  return () => { stopped = true; clearTimeout(timer); end?.(); };
}
