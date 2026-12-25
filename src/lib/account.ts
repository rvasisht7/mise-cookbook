import { getBackend, type Backend } from './backend';
import { DEFAULT_EQUIPMENT, useStore, type State } from './store';
import { SyncEngine } from './sync';

export type Phase = 'loading' | 'signed-out' | 'no-household' | 'ready' | 'error';

let engine: SyncEngine | null = null;
let listening = false;

const storage = { get: (k: string) => localStorage.getItem(k), set: (k: string, v: string) => localStorage.setItem(k, v) };

/** Signs in to the household (if accounts are set up) and starts syncing. */
export async function connect(): Promise<Phase> {
  const b = getBackend();
  if (!b) { useStore.setState({ account: null, syncStatus: 'local' }); return 'ready'; }
  const session = await b.getSession();
  if (!session) return 'signed-out';
  let m;
  try {
    m = await b.getMembership();
  } catch (e) {
    // offline at launch: open with what's saved on the phone and connect when the network is back
    const cached = useStore.getState().account;
    if (cached?.userId === session.userId) { useStore.setState({ syncStatus: 'offline' }); retryWhenOnline(); return 'ready'; }
    throw e;
  }
  if (!m) return 'no-household';

  const s = useStore.getState();
  // a different account than last time on this phone: don't mix their data with yours
  if (s.account && s.account.userId !== session.userId) clearLocalData();

  useStore.setState({
    account: { userId: session.userId, email: session.email, householdId: m.householdId, householdName: m.householdName, inviteCode: m.inviteCode, displayName: m.displayName },
    members: m.members
  });
  adoptLocalProfile(session.userId, m.displayName);

  engine?.stop();
  const names = () => Object.fromEntries(useStore.getState().members.map((x) => [x.userId, x.name]));
  engine = new SyncEngine(withMemberRefresh(b), useStore, session.userId, m.householdId, names, storage);
  try {
    await engine.start();
  } catch {
    engine.stop(); engine = null;
    useStore.setState({ syncStatus: 'offline' });
    retryWhenOnline();
    return 'ready';
  }

  // make sure everyone in the household has a profile for "Cooking for"
  ensureMemberProfiles();

  if (!listening) {
    listening = true;
    const wake = () => { if (document.visibilityState === 'visible') engine?.resync(); };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', () => engine?.resync());
  }
  return 'ready';
}

let retrying = false;
function retryWhenOnline() {
  if (retrying) return;
  retrying = true;
  const attempt = () => {
    if (engine) return;
    connect().catch(() => {}).finally(() => { if (!engine) setTimeout(attempt, 15_000); else retrying = false; });
  };
  window.addEventListener('online', attempt, { once: true });
  setTimeout(attempt, 15_000);
}

/** Members list is refreshed whenever someone joins or the connection comes back. */
function withMemberRefresh(b: Backend): Backend {
  return {
    ...b,
    subscribe(h, onRow, onReconnect) {
      return b.subscribe(h, onRow, async () => {
        const m = await b.getMembership().catch(() => null);
        if (m) useStore.setState({ members: m.members });
        ensureMemberProfiles();
        onReconnect();
      });
    }
  };
}

/** The "Me" profile made before accounts existed becomes your account's profile. */
function adoptLocalProfile(userId: string, displayName: string) {
  const s = useStore.getState();
  if (s.people.some((p) => p.memberId === userId)) return;
  const local = s.people.find((p) => p.memberId === 'local');
  const mine = local ? { ...local, id: userId, memberId: userId, name: displayName } : { id: userId, memberId: userId, name: displayName, allergies: [], avoid: [] };
  useStore.setState({ people: [mine, ...s.people.filter((p) => p !== local)] });
}

function ensureMemberProfiles() {
  const s = useStore.getState();
  const missing = s.members.filter((m) => !s.people.some((p) => p.memberId === m.userId));
  const renamed = s.people.map((p) => {
    const m = s.members.find((x) => x.userId === p.memberId);
    return m && m.name !== p.name ? { ...p, name: m.name } : p;
  });
  if (!missing.length && renamed.every((p, i) => p === s.people[i])) return;
  useStore.setState({ people: [...renamed, ...missing.map((m) => ({ id: m.userId, memberId: m.userId, name: m.name, allergies: [], avoid: [] }))] });
}

/** Wipes household data from this phone (sign out, or switching accounts). Settings stay. */
export function clearLocalData() {
  engine?.stop();
  engine = null;
  const keep = useStore.getState().settings;
  const fresh: Partial<State> = {
    account: null, members: [], partners: {}, syncStatus: 'local',
    people: [{ id: 'me', name: 'Me', allergies: [], avoid: [], memberId: 'local' }], equipment: DEFAULT_EQUIPMENT,
    cooked: {}, myRecipes: [], inventory: [], grocery: [], prices: [], lastFridgeUpdate: undefined,
    taste: {}, swipes: {}, saved: [], ratings: {}, cookingFor: [], cuisines: [], meals: [], weights: [], steps: {}, activities: [], foods: [], health: {},
    settings: { ...keep, apiKey: '', proxyToken: '' }
  };
  useStore.setState(fresh);
  for (const k of Object.keys(localStorage)) if (k.startsWith('mise-pending:') || k.startsWith('mise-synced:')) localStorage.removeItem(k);
}

/** Joining someone else's household: their kitchen wins, so drop this phone's kitchen data. Your own tracking is kept. */
export function prepareToJoin() {
  useStore.setState({ cooked: {}, myRecipes: [], inventory: [], grocery: [], prices: [], lastFridgeUpdate: undefined, equipment: DEFAULT_EQUIPMENT, people: useStore.getState().people.filter((p) => p.memberId === 'local') });
}

export async function signOut() {
  const b = getBackend();
  await engine?.flush().catch(() => {});
  clearLocalData();
  await b?.signOut();
}

export const syncNow = () => engine?.resync();
