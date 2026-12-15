/* Baniantree account (games.baniantreee.com)
   When Puzzle Quest runs inside the games site, the SDK (loaded by a script tag
   in index.html) turns the game's own achievements into account trophies, posts
   the active player's star total as the score, and keeps a small progress
   snapshot per player profile in the account. Only game progress is synced:
   never names, ages, avatars, the parent's details or the parent PIN. On its
   own, or when the SDK is missing, blocked or offline, nothing changes. */
import { localAdapter, store, type DB } from './db';
import type { Child } from './types';

type BtSdk = {
  ready(): Promise<{ embedded: boolean }>;
  trophy(id: string, title: string, emoji: string): Promise<unknown>;
  score(n: number): Promise<unknown>;
  save(data: unknown): Promise<unknown>;
  load(): Promise<unknown>;
};
const sdk = (): BtSdk | undefined => (window as unknown as { Baniantree?: BtSdk }).Baniantree;

/** The game's achievements that also count as account trophies (id → title, emoji). */
const TROPHIES: Record<string, [string, string]> = {
  first: ['First puzzle', '🎉'],
  five: ['5 puzzles solved', '🖐️'],
  twentyfive: ['Puzzle Pro', '🏅'],
  memory: ['Memory Master', '🧠'],
  pattern: ['Pattern Detective', '🔍'],
  logic: ['Logic Champion', '💡'],
  perfect: ['Perfect Solver', '🌟'],
  explorer: ['Puzzle Explorer', '🧭'],
  expert: ['Expert Level', '🚀'],
  daily: ['Daily Hero', '☀️'],
};

function award(achievementId: string) {
  const t = TROPHIES[achievementId];
  if (!t) return;
  try { sdk()?.trophy(achievementId, t[0], t[1])?.catch(() => {}); } catch { /* optional */ }
}
function btScore(n: number) {
  try { if (n > 0) sdk()?.score(n)?.catch(() => {}); } catch { /* optional */ }
}

/** Progress only: no name, age group, avatar or parent data. */
type Kid = { xp: number; stars: number; worlds: Record<string, number>; avatars: string[]; costumes: string[] };
type Snapshot = { v: 1; kids: Record<string, Kid> };

const kidOf = (c: Child): Kid => ({ xp: c.xp, stars: c.stars, worlds: { ...c.worldLevels }, avatars: c.unlockedAvatars, costumes: c.ownedCostumes });
const num = (n: unknown, fallback: number) => (typeof n === 'number' && Number.isFinite(n) ? n : fallback);
const strs = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : []);

let cloud: Record<string, Kid> = {};
let cloudReady = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function snapshot(db: DB): Snapshot {
  const kids: Record<string, Kid> = { ...cloud };
  for (const c of db.children) kids[c.id] = kidOf(c);
  // Keep it small: at most six profiles, the furthest along first.
  const top = Object.entries(kids).sort((a, b) => b[1].xp - a[1].xp).slice(0, 6);
  return { v: 1, kids: Object.fromEntries(top) };
}

function cloudSave() {
  if (!cloudReady) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    try { sdk()?.save(snapshot(store.get()))?.catch(() => {}); } catch { /* optional */ }
  }, 1500);
}

/** Merge saved progress into this device's profiles, never lowering anything. */
function merge(d: Snapshot) {
  const db = store.get();
  const saved = Object.entries(d.kids ?? {});
  if (!saved.length || !db.children.length) return;
  const pick = (c: Child): Kid | undefined => {
    const same = saved.find(([id]) => id === c.id);
    if (same) return same[1];
    // One profile on this device and none matching: it's the same player on a new device.
    if (db.children.length === 1) return [...saved].sort((a, b) => num(b[1].xp, 0) - num(a[1].xp, 0))[0][1];
    return undefined;
  };
  let changed = false;
  const children = db.children.map((c) => {
    const k = pick(c);
    if (!k) return c;
    const worlds = { ...c.worldLevels };
    for (const [w, n] of Object.entries(k.worlds ?? {})) worlds[w] = Math.max(worlds[w] ?? 0, num(n, 0));
    const next: Child = {
      ...c,
      xp: Math.max(c.xp, num(k.xp, 0)),
      stars: Math.max(c.stars, num(k.stars, 0)),
      worldLevels: worlds,
      unlockedAvatars: [...new Set([...c.unlockedAvatars, ...strs(k.avatars)])],
      ownedCostumes: [...new Set([...c.ownedCostumes, ...strs(k.costumes)])],
    };
    if (JSON.stringify(next) !== JSON.stringify(c)) changed = true;
    return next;
  });
  if (!changed) return;
  // Save locally and refresh the UI through the store's own path (same localStorage key and format).
  const next: DB = { ...db, children };
  store.useAdapter({ load: () => next, save: localAdapter.save });
  localAdapter.save(next);
}

let seenEarned = store.get().earned.length;
function activeStars(db: DB) {
  return db.children.find((c) => c.id === db.activeChildId)?.stars ?? 0;
}

export function connectBaniantree() {
  store.subscribe(() => {
    const db = store.get();
    if (db.earned.length > seenEarned) db.earned.slice(seenEarned).forEach((e) => award(e.achievementId));
    seenEarned = db.earned.length;
    cloudSave();
  });
  let prevStars = activeStars(store.get());
  store.subscribe(() => {
    const s = activeStars(store.get());
    if (s > prevStars) btScore(s);
    prevStars = s;
  });

  const run = async () => {
    try {
      const bt = sdk();
      if (!bt || !(await bt.ready()).embedded) return;
      const d = (await bt.load()) as Snapshot | null;
      if (d && d.v === 1 && d.kids && typeof d.kids === 'object') {
        for (const [id, k] of Object.entries(d.kids)) {
          if (k && typeof k === 'object') cloud[id] = { xp: num(k.xp, 0), stars: num(k.stars, 0), worlds: k.worlds && typeof k.worlds === 'object' ? k.worlds : {}, avatars: strs(k.avatars), costumes: strs(k.costumes) };
        }
        merge(d);
      }
      cloudReady = true;
      const db = store.get();
      // Trophies the player already earned before the account existed.
      const active = db.activeChildId;
      db.earned.filter((e) => e.childId === active).forEach((e) => award(e.achievementId));
      btScore(activeStars(db));
      cloudSave();
    } catch { /* optional */ }
  };
  if (sdk()) void run();
  else document.getElementById('btsdk')?.addEventListener('load', () => void run(), { once: true });
}
