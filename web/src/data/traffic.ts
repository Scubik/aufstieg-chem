import type { User } from 'firebase/auth';

const api = 'https://aufstieg-visits.ribbedoleander256.chatgpt.site';
const guestStorage = 'aufstieg_visitor_v2';
let memoryId = '';

async function post(path: string, payload: object, user?: User | null, signal?: AbortSignal) {
  const headers: Record<string,string> = { 'Content-Type': 'text/plain;charset=UTF-8' };
  if (user) headers.Authorization = 'Bearer ' + await user.getIdToken();
  if (!(path === 'progress' && 'ranking' in payload) && path !== 'report' && path !== 'note' && path !== 'profile' && choice() !== 'yes') throw new Error('No consent');
  const response = await fetch(api + '/' + path, {
    method: 'POST', headers, body: JSON.stringify(payload), signal,
    credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    keepalive: path !== 'report' && path !== 'profile',
  });
  if ((path==='note'||path==='profile') && response.status===409) return response;
  if (!response.ok) throw new Error([401,403].includes(response.status) ? 'blocked' : 'error');
  return response;
}

export async function fetchLab(user: User, signal: AbortSignal) {
  const response = await post('report', {lab:true}, user, signal);
  return response.json();
}

export async function fetchVsoshStats(user: User, signal: AbortSignal) {
  const response = await post('report', {vsosh:true}, user, signal);
  return response.json();
}

export async function fetchReport(user: User, audience: Audience, since: number, signal: AbortSignal) {
  const rows: TrafficRow[] = [];
  let cursor = 0;
  do {
    const response = await post('report', {audience,since,cursor,resolveCity:true}, user, signal);
    const page = await response.json() as {rows: TrafficRow[]; next: number};
    rows.push(...page.rows);
    if (!page.next || page.next <= cursor) break;
    cursor = page.next;
  } while (!signal.aborted);
  return rows;
}

function guestIdentity() {
  try {
    let id = localStorage.getItem(guestStorage);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(guestStorage, id);
    }
    return id;
  } catch { return memoryId ||= crypto.randomUUID(); }
}

const preference = 'aufstieg_optional_stats_v1';
const visitKey = 'aufstieg_visit_v1';
const guestKey = 'aufstieg_guest_visit';
const hour = 3600000;
const idleLimit = 30 * 60000;
const isLocalDev =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '::1');

export function choice() {
  if (isLocalDev) return 'no';
  const browser = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (browser.globalPrivacyControl || browser.doNotTrack === '1') return 'no';
  // Keep refusals recorded before the agreement page replaced the banner.
  try { return localStorage.getItem(preference) === 'no' ? 'no' : 'yes'; }
  catch { return 'no'; }
}

export type Audience = 'guest' | 'member';
export type NetworkPage = {
  rows:{uid:string;ip:string;city:string;country:string;source:string;firstSeen:number;lastSeen:number}[];
  next:number;
};
export async function fetchNetwork(user:User,audience:Audience,uid:string|undefined,cursor:number,signal:AbortSignal):Promise<NetworkPage>{
  const response=await post('report',{network:true,audience,uid,cursor},user,signal);
  return response.json();
}
function referralDomain(){
  try{
    const url=new URL(document.referrer);
    return /^https?:$/.test(url.protocol) && url.hostname!==location.hostname ? url.hostname : '';
  }catch{return ''}
}

export type TrafficRow = {
  ip?:string|null; city?:string|null; source?:string|null; country?:string|null;
  uid: string; audience: Audience; visit: string; seen: number; seconds: number;
  organic: number; inorganic: number; solved: number; pdf: number; converted: boolean;
  archive?: Record<string, number>;
  chains: Record<string, number>; elements: Record<string, number>;
};
type Action = 'archive' | 'organic' | 'inorganic' | 'solved' | 'pdf' | 'element';
let collect: ((action: Action, label?: string) => void) | undefined;
export function track(action: Action, label?: string) { collect?.(action, label); }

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
  memoryId = '';
  try { localStorage.removeItem(guestStorage); } catch { /* private browsing */ }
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
  if (choice() !== 'yes' || previous.uid !== guestIdentity()) return;
  await post('registration', {guest:previous.uid, id:previous.id, visit:previous.visit}, user);
}

function startVisit(user: User | null, uid: string, audience: Audience) {
  let last = Date.now();
  let activeAt = last;
  let previous = saved(visitKey);
  let row: TrafficRow;
  let id = '';
  let revision = 0;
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
    const { seen, converted, uid: visitor, audience: group, ...metrics } = row;
    const target = id;
    // Absolute snapshots prevent retrying a request from doubling counts.
    void post(user ? 'member' : 'visit', {
      ...metrics, id, network:true,source:previous.source, registered: user ? Date.parse(user.metadata.creationTime||'') || undefined : undefined, revision: ++revision, guest: user ? undefined : visitor,
    }, user)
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
      previous = { uid, visit, start: resume ? previous.start : now, last: now,
        source: resume || (user && previous && now-previous.last < idleLimit) ? previous.source : previous ? '' : referralDomain() };
      bucket = Math.floor(now / hour);
      id = crypto.randomUUID();
      elapsed = 0;
      row = { uid, visit, audience, seen: now, seconds: 0, organic: 0, inorganic: 0,
        solved: 0, pdf: 0, converted: false, chains: {}, elements: {} };
      if (audience === 'guest') remember(guestKey, { uid, id, visit, start: previous.start });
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
    if (action === 'archive' && label) {
      const map = row.archive ??= {};
      if (map[label] || Object.keys(map).length < 250) map[label] = Math.min(10000,(map[label] || 0)+1);
    } else if (action !== 'element' && action !== 'archive') row[action]++;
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
  if (choice() !== 'yes') {
    if (choice() === 'no') cleanUpGuest();
    return;
  }
  let end: (() => void) | undefined;
  const timer = window.setTimeout(() => {
    if (user) void markRegistration(user).catch(() => {});
    end = user ? startVisit(user, user.uid, 'member') : startVisit(null, guestIdentity(), 'guest');
  }, 0);
  return () => { clearTimeout(timer); end?.(); };
}

export type HistoryData = {
  current: string;
  rows: {period:string;reach:number;visits:number;seconds:number;organic:number;inorganic:number;solved:number;pdf:number}[];
};

export async function fetchHistory(user: User, audience: Audience, signal: AbortSignal): Promise<HistoryData> {
  while (!signal.aborted) {
    const response = await post('report',{audience,history:true},user,signal);
    const data = await response.json();
    if (data.pending) continue;
    if (!data.current || !Array.isArray(data.rows)) throw new Error('Invalid archive');
    return data;
  }
  throw new Error('Aborted');
}

export async function profileContact(user:User, change?:{telegram:string;previous:string}, signal?:AbortSignal) {
  const res=await post('profile',change??{},user,signal);
  const {telegram}=await res.json();
  if(typeof telegram!=='string')throw new Error('Missing contact');
  return {telegram,conflict:res.status===409};
}

export type Profile = {
  telegram?:string;
  uid:string; name:string; email:string; registered:number|null; firstSeen:number|null; lastSeen:number|null;
  seconds?:number|null; note:string; author:string; edited:number; version:number;
};
export async function getDirectory(user:User,audience:Audience,signal:AbortSignal){
  let cursor=0;
  const rows:Profile[]=[];
  do {
    const response=await post('report',{audience,directory:true,cursor},user,signal);
    const page=await response.json() as {rows:Profile[];next:number};
    rows.push(...page.rows);
    if(!page.next || page.next<=cursor)break;
    cursor=page.next;
  }while(!signal.aborted);
  return rows;
}
export async function saveNote(user:User,audience:Audience,uid:string,note:string,version:number):Promise<Profile|{current:Profile}>{
  const result=await post('note',{audience,uid,note,version},user);
  return result.json();
}

export type StudyReport = {
  labs?:Record<string,string[]>; streaks?:{uid:string;best:number}[];
  views: {audience: Audience; material: string; opens: number}[];
  rows: {uid: string; contest:string; solved:number}[];
  chains: {uid: string; organic:number; inorganic:number}[];
};

export async function fetchStudy(user: User, signal: AbortSignal) {
  let cursor = 0;
  const data: StudyReport = {views:[],rows:[],chains:[]};
  do {
    const page = await (await post('report',{study:true,cursor},user,signal)).json();
    if (!cursor) { data.views=page.views; data.chains=page.chains; data.streaks=page.streaks; data.labs=page.labs; }
    data.rows.push(...page.rows);
    cursor = page.next;
  } while (cursor && !signal.aborted);
  return data;
}

export async function syncChainTotals(user:User, organic:number, inorganic:number) {
  await post('progress',{chainTotals:true,organic,inorganic},user);
}

export function postRanking(user:User, payload:object, signal:AbortSignal) {
  return post('progress',payload,user,signal);
}
