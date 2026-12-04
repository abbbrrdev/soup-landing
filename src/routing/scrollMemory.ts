import { parseHash } from './routes';

/**
 * Where the visitor was on each page, so Back / Forward (and "← All
 * projects") bring them back to it instead of to the top.
 *
 * Every history entry gets a key in `history.state`. Leaving a page by a link
 * stores its scroll position and the link that was followed in that entry
 * (replaceState, at the click); scrolling also keeps a copy in sessionStorage
 * by entry key, for entries left without a click (the browser's Back button)
 * and when history.state cannot be written. Returning to an entry that has a
 * key is a traversal: App restores it (restoreScroll) once the page below it
 * has its height. A new entry (any link) starts as before: top or anchor.
 *
 * The browser's own restoration is off (`scrollRestoration = 'manual'`): it
 * would jump to the old offset before the lazy sections exist, then the page
 * would grow under it.
 */

export interface FocusTarget {
  /** Nearest ancestor with an id (a card, a section). */
  within?: string | undefined;
  href: string;
  /** Which of the links with this href inside `within`. */
  index: number;
}

export interface SavedPlace {
  y: number;
  focus?: FocusTarget | undefined;
  /** When it was saved (ms), to take the newer of the two copies. */
  t: number;
}

interface EntryMemory {
  key: string;
  /** Key of the home entry this one was opened from by a link. */
  from?: string | undefined;
  saved?: SavedPlace;
}

const STATE_FIELD = 'scrollMemory';
const STORE_PREFIX = 'scroll:';
const PERSIST_MS = 200;
/** How long a restore keeps following the page's height before giving up. */
const RESTORE_MAX_MS = 4000;
/** The page's height must stay put this long (after `ready`) for a restore to end. */
const QUIET_MS = 250;
const STOP_INPUT = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

let currentKey = '';
let returning: SavedPlace | null = null;
let pendingFrom: string | undefined;
let pendingCard: string | undefined;
let homeSeen = false;
let lastFocus: FocusTarget | undefined;
let persistTimer = 0;
let cancelRestore: (() => void) | undefined;

const isHomeHash = (hash: string) => parseHash(hash).name === 'home';

function memoryOf(state: unknown): EntryMemory | undefined {
  if (!state || typeof state !== 'object') return undefined;
  const value = (state as Record<string, unknown>)[STATE_FIELD];
  if (!value || typeof value !== 'object') return undefined;
  const key = (value as EntryMemory).key;
  return typeof key === 'string' ? (value as EntryMemory) : undefined;
}

function writeMemory(memory: EntryMemory) {
  try {
    const state: unknown = history.state;
    const base = state && typeof state === 'object' ? state : {};
    history.replaceState({ ...base, [STATE_FIELD]: memory }, '');
  } catch {
    // Too many calls (Safari) or no history: sessionStorage still has it.
  }
}

function readStored(key: string): SavedPlace | null {
  try {
    const raw = sessionStorage.getItem(STORE_PREFIX + key);
    if (!raw) return null;
    const value = JSON.parse(raw) as SavedPlace;
    return typeof value?.y === 'number' ? value : null;
  } catch {
    return null;
  }
}

function store(key: string, place: SavedPlace) {
  try {
    sessionStorage.setItem(STORE_PREFIX + key, JSON.stringify(place));
  } catch {
    // Storage full or blocked: history.state alone.
  }
}

function newKey(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function here(focus?: FocusTarget): SavedPlace {
  return { y: Math.round(window.scrollY), focus, t: Date.now() };
}

/** The newer of the entry's two copies. */
function savedFor(memory: EntryMemory): SavedPlace | null {
  const stored = readStored(memory.key);
  const inState = memory.saved ?? null;
  if (!stored) return inState;
  if (!inState) return stored;
  return stored.t > inState.t ? { ...stored, focus: stored.focus ?? inState.focus } : inState;
}

function enter() {
  if (isHomeHash(window.location.hash)) homeSeen = true;
  const memory = memoryOf(history.state);
  if (memory) {
    currentKey = memory.key;
    returning = savedFor(memory);
    lastFocus = returning?.focus;
  } else {
    currentKey = newKey();
    returning = null;
    lastFocus = undefined;
    writeMemory({ key: currentKey, from: pendingFrom });
  }
  pendingFrom = undefined;
}

function focusTargetOf(link: HTMLAnchorElement, href: string): FocusTarget {
  const box = link.parentElement?.closest<HTMLElement>('[id]');
  const scope: ParentNode = box ?? document;
  const same = Array.from(scope.querySelectorAll('a[href]')).filter(
    (a) => a.getAttribute('href') === href,
  );
  return { within: box?.id, href, index: Math.max(0, same.indexOf(link)) };
}

function onClick(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }
  const link =
    event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
  const href = link?.getAttribute('href');
  if (!link || !href?.startsWith('#') || href === window.location.hash) return;
  cancelPersist();
  lastFocus = focusTargetOf(link, href);
  const place = here(lastFocus);
  const memory = memoryOf(history.state) ?? { key: currentKey };
  writeMemory({ ...memory, saved: place });
  store(currentKey, place);
  if (isHomeHash(window.location.hash) && href.startsWith('#/projects/')) pendingFrom = currentKey;
}

function cancelPersist() {
  window.clearTimeout(persistTimer);
  persistTimer = 0;
}

function onScroll() {
  if (persistTimer) return;
  const key = currentKey;
  persistTimer = window.setTimeout(() => {
    persistTimer = 0;
    if (key === currentKey) store(key, here(lastFocus));
  }, PERSIST_MS);
}

/** Installs the memory; call once, before the app renders (its hashchange runs first). */
export function initScrollMemory(): void {
  if (typeof window === 'undefined') return;
  try {
    history.scrollRestoration = 'manual';
  } catch {
    // Not supported: the browser may jump first, the restore corrects it.
  }
  enter();
  window.addEventListener('hashchange', () => {
    cancelRestore?.();
    enter();
  });
  document.addEventListener('click', onClick, true);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pagehide', () => store(currentKey, here(lastFocus)));
}

/** The place to return to, when the current entry was reached by Back / Forward (or a reload). */
export function takeReturn(): SavedPlace | null {
  const place = returning;
  returning = null;
  return place;
}

/**
 * "← All projects": straight back to the home entry this project page was
 * opened from (its place and focus are restored); otherwise, if the home page
 * was visited, the link goes on to the home page and lands on this project's
 * card (takePendingCard). Returns whether the link's navigation was replaced.
 */
export function leaveToHome(projectId: string): boolean {
  const memory = memoryOf(history.state);
  if (memory?.from) {
    history.back();
    return true;
  }
  pendingCard = homeSeen ? projectId : undefined;
  return false;
}

export function takePendingCard(): string | undefined {
  const id = pendingCard;
  pendingCard = undefined;
  return id;
}

function findFocus(target: FocusTarget | undefined): HTMLElement | null {
  if (!target) return null;
  const box = target.within ? document.getElementById(target.within) : null;
  const scope: ParentNode = box ?? document;
  const same = Array.from(scope.querySelectorAll<HTMLAnchorElement>('a[href]')).filter(
    (a) => a.getAttribute('href') === target.href,
  );
  return same[target.index] ?? same[0] ?? box;
}

function inView(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight;
}

function jump(y: number) {
  window.scrollTo({ top: y, left: 0, behavior: 'instant' });
}

/**
 * Scrolls to `top()` now and again whenever the page's height changes, until
 * `ready` has resolved and the height has stayed put for a moment (or the
 * visitor scrolls themselves); then focuses `focus()` without scrolling,
 * bringing it into view first if the page is laid out differently now.
 */
export function settleScroll(
  top: () => number,
  focus: () => HTMLElement | null,
  ready: Promise<unknown> = Promise.resolve(),
): void {
  cancelRestore?.();
  let isReady = false;
  let quiet = 0;
  let limit = 0;
  let ended = false;
  let observer: ResizeObserver | undefined;

  const finish = (byVisitor: boolean) => {
    if (ended) return;
    ended = true;
    cancelRestore = undefined;
    observer?.disconnect();
    window.clearTimeout(quiet);
    window.clearTimeout(limit);
    STOP_INPUT.forEach((type) => window.removeEventListener(type, stop, true));
    if (byVisitor) return;
    jump(top());
    const el = focus();
    if (!el) return;
    if (!inView(el)) el.scrollIntoView({ block: 'center', behavior: 'instant' });
    el.focus({ preventScroll: true });
  };
  const stop = () => finish(true);
  const waitQuiet = () => {
    window.clearTimeout(quiet);
    if (isReady) quiet = window.setTimeout(() => finish(false), QUIET_MS);
  };

  jump(top());
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => {
      if (ended) return;
      jump(top());
      waitQuiet();
    });
    observer.observe(document.body);
  }
  STOP_INPUT.forEach((type) =>
    window.addEventListener(type, stop, { capture: true, passive: true }),
  );
  limit = window.setTimeout(() => finish(false), RESTORE_MAX_MS);
  cancelRestore = stop;
  void ready.then(() => {
    isReady = true;
    waitQuiet();
  });
}

/** Back / Forward: the saved offset, then focus on the link the visitor left by. */
export function restoreScroll(place: SavedPlace, ready?: Promise<unknown>): void {
  settleScroll(
    () => place.y,
    () => findFocus(place.focus),
    ready,
  );
}
