import { describe, expect, it } from 'vitest';
import { fromFile, toFile, type Answer, type Round } from '../src/data/db';
import { CHUNK, keyOf, Sync, type Collection, type Entries, type Status } from '../src/data/sync';

const answer = (at: number, partId = 'fornix', passed = true): Answer => ({ at, partId, mode: 'test', unit: 'deep-limbic', passed, clean: passed, hints: 0, revealed: false, wrong: 0, ms: 900 });
const round = (at: number): Round => ({ at, mode: 'test', unit: 'deep-limbic', ms: 1, clean: 1, total: 7, score: 10 });
const tick = (n = 20) => new Promise((r) => setTimeout(r, n));

/** The shared store: whole documents, last writer wins, everyone hears of every change. */
class Cloud {
  docs = new Map<string, Record<string, unknown>>(); listeners = new Set<(cached: boolean) => void>(); writes = 0; down = false;
  join(cachedFirst = false): Collection {
    return {
      doc: (id) => ({ set: async (data) => { await tick(1); if (this.down) throw { code: 'unavailable' }; this.writes++; this.docs.set(id, structuredClone(data)); this.listeners.forEach((f) => f(false)); } }),
      onSnapshot: (next) => { const f = (fromCache: boolean) => next({ docs: fromCache ? [] : [...this.docs].map(([id, d]) => ({ id, exists: true, data: () => d })), metadata: { fromCache } }); this.listeners.add(f); if (cachedFirst) f(true); else queueMicrotask(() => f(false)); return () => this.listeners.delete(f); },
    };
  }
}
class Device {
  all: Entries = { answers: [], rounds: [], values: {} }; status: Status = 'local'; sync: Sync;
  constructor(cloud: Cloud, name: string, cachedFirst = false) {
    this.sync = new Sync(cloud.join(cachedFirst), name, () => this.all, (e) => {
      const have = new Set([...this.all.answers, ...this.all.rounds].map(keyOf)); this.all.answers.push(...e.answers.filter((a) => !have.has(keyOf(a)))); this.all.rounds.push(...e.rounds.filter((a) => !have.has(keyOf(a))));
      for (const [k, v] of Object.entries(e.values)) if (v.at > (this.all.values[k]?.at ?? 0)) this.all.values[k] = v;
    }, (s) => { this.status = s; }, 2);
  }
  add(...a: Answer[]) { this.all.answers.push(...a); this.sync.touch(); return this; }
  get times() { return this.all.answers.map((a) => a.at).sort((a, b) => a - b); }
}

describe('progress on two devices', () => {
  it('ends up the same on both, whoever answered', async () => {
    const cloud = new Cloud(), mac = new Device(cloud, 'mac').add(answer(1), answer(2)), phone = new Device(cloud, 'phone').add(answer(3)); mac.sync.start(); phone.sync.start(); await tick(40);
    expect(mac.times).toEqual([1, 2, 3]); expect(phone.times).toEqual([1, 2, 3]); expect(mac.status).toBe('synced');
    mac.add(answer(4)); phone.add(answer(5)); await tick(40); expect(mac.times).toEqual([1, 2, 3, 4, 5]); expect(phone.times).toEqual(mac.times);
  });
  it('sends answers given while offline once the connection is back', async () => {
    const cloud = new Cloud(), mac = new Device(cloud, 'mac'); mac.sync.start(); await tick(); cloud.down = true; mac.add(answer(1)); await tick(); expect(mac.status).toBe('waiting');
    cloud.down = false; mac.sync.touch(); await tick(); const phone = new Device(cloud, 'phone'); phone.sync.start(); await tick(); expect(phone.times).toEqual([1]); expect(mac.status).toBe('synced'); mac.sync.end();
  });
  it('writes nothing while it has only an old copy to go by', async () => { const cloud = new Cloud(), mac = new Device(cloud, 'mac', true).add(answer(1)); mac.sync.start(); await tick(); expect(cloud.writes).toBe(0); });
  it('repairs a log that another tab of the same browser wrote over', async () => {
    const cloud = new Cloud(), a = new Device(cloud, 'mac').add(answer(1)), b = new Device(cloud, 'mac').add(answer(2)); a.sync.start(); b.sync.start(); await tick(80);
    const c = new Device(cloud, 'phone'); c.sync.start(); await tick(); expect(c.times).toEqual([1, 2]);
  });
  it('splits a long history into small documents and does not write them again', async () => {
    const cloud = new Cloud(), mac = new Device(cloud, 'mac').add(...Array.from({ length: CHUNK * 2 + 10 }, (_, i) => answer(i + 1))); mac.all.rounds.push(round(5)); mac.sync.start(); await tick(60);
    expect([...cloud.docs.keys()]).toEqual(['log-mac-0', 'log-mac-1', 'log-mac-2']); expect(JSON.stringify(cloud.docs.get('log-mac-0')).length).toBeLessThan(100_000);
    const before = cloud.writes; mac.sync.touch(); await tick(); expect(cloud.writes).toBe(before); mac.add(answer(9999)); await tick(); expect(cloud.writes).toBe(before + 1);
  });
  it('keeps the newest choice of level', async () => {
    const cloud = new Cloud(), mac = new Device(cloud, 'mac'), phone = new Device(cloud, 'phone'); mac.all.values.level = { value: 2, at: 10 }; phone.all.values.level = { value: 3, at: 20 }; mac.sync.start(); phone.sync.start(); await tick(40);
    expect(mac.all.values.level).toEqual({ value: 3, at: 20 }); expect(phone.all.values.level).toEqual({ value: 3, at: 20 });
  });
});
describe('a copy in a file', () => {
  const all: Entries = { answers: [{ ...answer(1), id: 7 }], rounds: [round(2)], values: { level: { value: 2, at: 3 } } };
  it('comes back as it was', () => expect(fromFile(toFile(all))).toEqual({ ...all, answers: [answer(1)] }));
  it('refuses other files with a clear message', () => { for (const t of ['', '[]', '{"app":"Other"}', '{"app":"NeuroAtlas","version":1}']) expect(() => fromFile(t)).toThrow('not a NeuroAtlas copy'); expect(() => fromFile('{"app":"NeuroAtlas","version":2,"answers":[],"rounds":[]}')).toThrow('newer'); });
  it('drops damaged rows and keeps the rest', () => expect(fromFile(JSON.stringify({ app: 'NeuroAtlas', version: 1, answers: [answer(1), null, { partId: 3 }, { ...answer(2), mode: 'x' }], rounds: [{}], values: { level: 3 } }))).toEqual({ answers: [answer(1)], rounds: [], values: {} }));
});
