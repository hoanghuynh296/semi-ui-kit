// Internal: the logic of historyLayer.ts with no imports, so a test can run it against a fake history. See there for what
// a layer is. Every change of the history goes through one queue, so nothing is pushed while a traversal we caused is
// still on its way (StrictMode, a close followed at once by an open, two layers closing in one tick).
//
// A reload, or a tab the browser restored, can stand on such an entry: it shows what the one below shows, so it is popped
// at once (`sweep`), else the first Back would show nothing.
//
// Three rules make it safe for an app that navigates while a layer closes:
// - our own traversals are only ours: the popstate is stopped in the capture phase, so the router never hears it and a
//   navigation it has on the way is not discarded;
// - from the release until that popstate, other code's `pushState` / `replaceState` are held and written afterwards, on
//   the entry the traversal lands on (else the traversal would undo the navigation);
// - an entry something else has been pushed over is left where it is and stepped over when Back reaches it.
export interface LayerEnv {
  win: {
    history: {
      state: unknown;
      length: number;
      scrollRestoration?: "auto" | "manual";
      pushState(state: unknown, title: string, url?: string | URL | null): void;
      replaceState(state: unknown, title: string, url?: string | URL | null): void;
      go(delta: number): void;
      back(): void;
    };
    /** The Navigation API, where there is one. */
    navigation?: { canGoBack?: boolean; addEventListener?(type: string, listener: (event: any) => void): void };
    location: { pathname: string; search: string; hash?: string };
    /** Where there is one: `(pointer: coarse)` says whether a touch screen is the way in. */
    matchMedia?: (query: string) => { matches: boolean };
    addEventListener(type: string, listener: (event: any) => void, capture?: boolean): void;
  };
  /** Replace the search of the current URL (and tell the readers). */
  write: (search: string) => void;
  /** Fired after a write to the URL: the layers note the search that is current. */
  urlEvent: string;
  /** Fired after a `pushState` to the URL by the kit; an event with a `detail` is a navigation, not a filter. */
  pushEvent: string;
  /** Tell the URL readers: they did not hear the popstate of our own traversal. */
  notify?: () => void;
  /** Another traversal of the kit is on its way (`popEntry`): wait for its URL event. */
  blocked?: () => boolean;
  /** A script (`history.back()`, a link's `router.back()`) started the traversal that is on its way: the browser animated nothing. */
  scripted?: () => boolean;
  /** Marks a layer may carry (`open(…, marks)`): an earlier load's must not be copied to another entry. */
  marks?: string[];
}

const MARK = "__semiLayer";
// on an entry above a layer's own one (a filter pushed while it is open): { id of the layer, how many entries above it }
const ABOVE = "__semiAbove";
// on a layer's entry: the scroll restoration of the entry it was pushed over
const RESTORE = "__semiRestore";
/**
 * How a layer is closed by the user's Back: `instant` when the browser has already animated the step (the back swipe
 * slides the page itself), so the owner must not play its exit animation too.
 */
export interface CloseInfo {
  instant: boolean;
}

/**
 * The browser's own animation of a popstate: `PopStateEvent.hasUAVisualTransition` says it. Where the browser cannot tell
 * (the property is absent) a touch screen is assumed to have played it (the edge swipe), unless a script started the
 * step (`scripted`: a × that goes back through the history); a mouse is not.
 */
export function animatedByBrowser(event: { hasUAVisualTransition?: boolean } | undefined, win: Pick<LayerEnv["win"], "matchMedia">, scripted = false) {
  if (typeof event?.hasUAVisualTransition === "boolean") return event.hasUAVisualTransition;
  return !scripted && win.matchMedia?.("(pointer: coarse)").matches === true;
}

/** How long after the user's Back a layer's owner has to close it, before it counts as declined. */
const DECIDE_MS = 50;

type Restoration = "auto" | "manual" | undefined;
type Layer = {
  id: string;
  close: (how: CloseInfo) => void;
  search: string;
  path: string;
  extra: number;
  pushed: boolean;
  /** Marks of the layer's own kind on its entry (the unsaved-form guard); a layer without them is an overlay. */
  state?: Record<string, unknown>;
  restoration?: Restoration;
};
/** The page a sweep started on, and how far down it has gone. */
type Sweep = { search: string; path: string; hash: string; steps: number; restoration: Restoration; returning?: boolean };
type Op = { kind: "push"; layer: Layer } | { kind: "forward"; layer: Layer } | { kind: "pop"; n: number; search: string; restoration: Restoration };
type Held = { push: boolean; run: () => void };

export function createHistoryLayers({ win, write, urlEvent, pushEvent, notify, blocked, scripted, marks: kinds = [] }: LayerEnv) {
  const stack: Layer[] = [];
  /** Taken by the user's Back; kept here until the owner releases it, or does not. */
  const pending: Layer[] = [];
  const queue: Op[] = [];
  const settled: (() => void)[] = [];
  const watchers = new Set<() => void>();
  const ownKeys = new Set([MARK, ABOVE, RESTORE, ...kinds]);
  /** A `history.go` we caused is on its way: nothing is pushed or popped until its popstate. */
  let busy: { search: string | null; restoration: Restoration; sweep?: Sweep } | null = null;
  let held: Held[] | null = null;
  let release_: (() => void) | null = null;
  /** The history as our last push left it: a longer one, or another path, means someone else wrote since. */
  let tip: { length: number; path: string } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pops = 0;
  let scheduled = false;
  let bound = false;
  let ids = 0;
  // history.state survives a reload: a mark left by an earlier load must not match a layer of this one
  const load = Math.random().toString(36).slice(2, 8) + "-";

  const search = () => win.location.search;
  const path = () => win.location.pathname;
  const state = () => win.history.state as { [MARK]?: string; [ABOVE]?: { id: string; depth: number }; [RESTORE]?: Restoration } | null;
  /** The entry of a layer itself (marked, or noted so after a write dropped the mark), not one pushed above it. With no
   *  live layer on the stack it shows what the entry below shows. */
  const isEntry = (st: ReturnType<typeof state>) => st?.[MARK] !== undefined || st?.[ABOVE]?.depth === 0;
  const changed = () => queueMicrotask(() => watchers.forEach((f) => f()));

  /** The current entry is one of ours, or nothing was pushed since our last one. */
  function ours() {
    const st = state();
    if (st?.[MARK]?.startsWith(load) || st?.[ABOVE]?.id.startsWith(load)) return true;
    return !!tip && win.history.length === tip.length && path() === tip.path;
  }

  // note on the current entry where it is for the top layer, so Back and Forward read it instead of counting pops (#399).
  // A `replace` write drops the state, so this runs after every write.
  function stamp() {
    const top = stack[stack.length - 1];
    const st = state();
    if (!top || busy || held || path() !== top.path || (st?.[MARK] === top.id && !top.extra)) return;
    if (st?.[ABOVE]?.id === top.id && st[ABOVE].depth === top.extra) return;
    if (tip && win.history.length > tip.length) return; // a navigation's entry, not the layer's
    const restore = !top.extra && top.restoration ? { [RESTORE]: top.restoration } : {};
    win.history.replaceState({ ...(st && typeof st === "object" ? st : {}), ...restore, [ABOVE]: { id: top.id, depth: top.extra } }, "");
  }

  const strip = (st: unknown) => {
    if (!st || typeof st !== "object") return st;
    const own = Object.entries(st as Record<string, unknown>).filter(([k]) => !ownKeys.has(k));
    return own.length === Object.keys(st).length ? st : Object.fromEntries(own);
  };

  /** Keep other code's history writes until our traversal has landed. */
  function hold() {
    if (held) return;
    const writes: Held[] = (held = []);
    const h = win.history;
    const undo = (["pushState", "replaceState"] as const).map((name) => {
      const own = Object.prototype.hasOwnProperty.call(h, name);
      const original = h[name];
      const wrapper = (st: unknown, title: string, url?: string | URL | null) => {
        // released, yet still called: a router patched over it meanwhile (Next does on mount). Holding it then would
        // lose the write, and grow the very list being replayed for ever
        if (held !== writes) return original.call(h, st, title, url);
        writes.push({ push: name === "pushState", run: () => h[name](strip(st), title, url) });
      };
      h[name] = wrapper;
      return () => {
        if (h[name] !== wrapper) return;
        if (own) h[name] = original;
        else delete (h as Partial<typeof h>)[name];
      };
    });
    release_ = () => undo.forEach((u) => u());
  }

  /** Stop holding; returns the writes to run. */
  function unhold() {
    const writes = held ?? [];
    held = null;
    release_?.();
    release_ = null;
    return writes;
  }

  function replay(writes: Held[] = unhold()) {
    for (const w of writes) w.run();
    if (writes.length) notify?.();
  }

  /** `quiet`: the router did not hear the traversal, so it still holds the URL being restored and must not be told (a
   *  write it hears discards a navigation it has on the way). Its own state on the entry makes it let the write through. */
  function restore(s: string, again: boolean, quiet = false) {
    const at = path();
    const length = win.history.length;
    const seen = pops;
    const put = () => {
      // not once anything moved: a push, or a traversal (a close that goes back itself)
      if (path() !== at || win.history.length !== length || pops !== seen || search() === s) return;
      if (quiet) win.history.replaceState(win.history.state, "", `${at}${s}${win.location.hash ?? ""}`);
      else write(s);
    };
    put();
    if (again) setTimeout(put, 150); // once the router has settled the URL
  }

  function doPush(layer: Layer) {
    const st = win.history.state;
    const own: Record<string, unknown> = { ...(st && typeof st === "object" ? st : {}), ...layer.state, [MARK]: layer.id };
    delete own[ABOVE]; // the note of the entry below is not this one's
    delete own[RESTORE];
    // "manual" on the entry below and on ours: popping must not move the page under the layer
    layer.restoration = win.history.scrollRestoration;
    if (layer.restoration) {
      win.history.scrollRestoration = "manual";
      own[RESTORE] = layer.restoration;
    }
    win.history.pushState(own, "");
    layer.pushed = true;
    layer.search = search();
    layer.path = path();
    layer.extra = 0;
    stack.push(layer);
    tip = { length: win.history.length, path: path() };
    changed();
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      drain();
    });
  }

  function traverse(delta: number, to: NonNullable<typeof busy>) {
    busy = to;
    timer = setTimeout(() => settle(false), 1000); // no popstate came (nothing to pop): go on
    win.history.go(delta);
  }

  /** After a load: nothing is open, yet the current entry is one a layer of an earlier load pushed. Leave it. */
  function sweep() {
    // once per document: a second copy of this module (hot reload) must not pop a live layer's entry
    const doc = win as { __semiSwept?: boolean };
    if (doc.__semiSwept) return;
    doc.__semiSwept = true;
    const st = state();
    if (!isEntry(st) || win.history.length < 2 || win.navigation?.canGoBack === false) return;
    hold();
    const from: Sweep = { search: search(), path: path(), hash: win.location.hash ?? "", steps: 1, restoration: st?.[RESTORE] };
    traverse(-1, { search: null, restoration: undefined, sweep: from });
  }

  /** A step of the sweep has landed (`landed` false: the browser did not move). */
  function swept(from: Sweep, landed: boolean) {
    const st = state();
    if (from.returning) win.history.replaceState(strip(st), ""); // an ordinary entry from here on
    else if (landed && isEntry(st)) {
      // layers were stacked
      from.steps++;
      from.restoration = st?.[RESTORE] ?? from.restoration;
      return traverse(-1, { search: null, restoration: undefined, sweep: from });
    } else if (landed && path() !== from.path) {
      // the entry below is another page (the app rewrote the layer's URL): Back from it shows a change, so it stays
      from.returning = true;
      return traverse(from.steps, { search: null, restoration: undefined, sweep: from });
    }
    const writes = unhold();
    if (landed && !from.returning) {
      if (from.restoration) win.history.scrollRestoration = from.restoration;
      // what the URL said (a filter written on the layer's entry) goes to the entry we are on, as when a layer closes
      const url = `${from.path}${from.search}${from.hash}`;
      if (`${path()}${search()}${win.location.hash ?? ""}` !== url) win.history.replaceState(win.history.state, "", url);
    }
    replay(writes);
    notify?.();
    drain();
  }

  function drain() {
    while (!busy && queue.length && !blocked?.()) {
      if (queue[0].kind !== "pop") replay(); // held writes belong under what goes on top
      const op = queue.shift()!;
      if (op.kind === "push") doPush(op.layer);
      else if (op.kind === "forward") {
        // the entry is still ahead: go back onto it, which is not a new entry (a push without a tap may be skipped)
        stack.push(op.layer);
        changed();
        traverse(1, { search: null, restoration: undefined });
      } else {
        let { n, restoration } = op;
        while (queue[0]?.kind === "pop") {
          const next = queue.shift() as Extract<Op, { kind: "pop" }>; // layers closing together: one step
          n += next.n;
          if (next.restoration === "auto") restoration = "auto";
        }
        hold();
        traverse(-n, { search: op.search, restoration });
      }
    }
    if (!busy && !queue.length) {
      replay();
      for (const fn of settled.splice(0)) fn();
    }
  }

  /** Our traversal has landed. */
  function settle(landed = true) {
    if (!busy) return;
    clearTimeout(timer);
    const { search: s, restoration, sweep: from } = busy;
    busy = null;
    if (from) return swept(from, landed);
    if (restoration) win.history.scrollRestoration = restoration;
    if (queue[0]?.kind !== "pop") {
      const writes = unhold();
      // a navigation is waiting to be written: the router has already moved on, the old query must not come back
      if (s !== null && !writes.some((w) => w.push)) restore(s, false, true);
      replay(writes);
      notify?.();
    }
    drain();
  }

  /** The user's Back (or Forward). */
  function onPop(event?: { hasUAVisualTransition?: boolean }) {
    const top = stack[stack.length - 1];
    if (top) {
      const st = state();
      // Back or Forward between the layer's entry and those pushed above it (a filter): the layer stays
      const depth = st?.[MARK] === top.id ? 0 : st?.[ABOVE]?.id === top.id ? st[ABOVE].depth : top.extra > 0 ? top.extra - 1 : undefined;
      if (depth !== undefined) {
        top.extra = depth;
        top.search = search();
        return;
      }
      stack.pop();
      pending.push(top);
      changed();
      if (top.restoration) win.history.scrollRestoration = top.restoration;
      restore(top.search, true);
      const at = path();
      top.close({ instant: animatedByBrowser(event, win, scripted?.()) });
      setTimeout(() => decide(top, at), DECIDE_MS);
      return;
    }
    tip = null;
    // an entry of a layer that is gone (the page was left, or Forward after a Back): not a stop, step over it
    if (isEntry(state())) win.history.back();
  }

  /** The owner did not close the layer Back took: it declined (busy), or asks first. It keeps its entry. */
  function decide(layer: Layer, at: string) {
    const i = pending.indexOf(layer);
    if (i < 0) return;
    pending.splice(i, 1);
    if (path() !== at) return changed(); // closing navigated: the entry is gone
    queue.push({ kind: "forward", layer });
    drain();
  }

  function bind() {
    if (bound) return;
    bound = true;
    win.addEventListener(
      "popstate",
      (event) => {
        pops++;
        if (!busy) return;
        event?.stopImmediatePropagation?.(); // ours: nobody else hears it
        settle();
      },
      true,
    );
    win.addEventListener("popstate", (event) => {
      if (!busy) onPop(event);
    });
    win.addEventListener(urlEvent, () => {
      for (const l of stack) l.search = search();
      stamp();
      if (queue.length) schedule(); // the traversal we waited for has landed
    });
    // a reload keeps history.state only: note the layer again when the app rewrites its entry (`router.refresh`), at
    // once, since a write as the page goes is not kept. Only the Navigation API hears the app's own writes.
    win.navigation?.addEventListener?.("currententrychange", (event) => event.navigationType === "replace" && queueMicrotask(stamp));
    win.addEventListener(pushEvent, (event) => {
      const top = stack[stack.length - 1];
      if (!top || event?.detail) return;
      top.extra += 1;
      if (held) return; // counted now, noted once it is written
      tip = { length: win.history.length, path: path() };
      stamp();
    });
    sweep();
  }

  /**
   * Give a layer its history entry; the returned function releases it (pops the entry unless Back already did).
   * `marks` make it a layer that is not an overlay (the unsaved-form guard): they go on its entry.
   */
  function open(close: (how: CloseInfo) => void, marks?: Record<string, unknown>) {
    bind();
    for (const k of Object.keys(marks ?? {})) ownKeys.add(k);
    const layer: Layer = { id: `${load}${++ids}`, close, search: search(), path: path(), extra: 0, pushed: false, state: marks };
    // layers Back took but whose owner keeps them open (it asks with a dialog: this one) get their entry back first
    while (pending.length) queue.push({ kind: "forward", layer: pending.pop()! });
    if (!busy && !queue.length && !blocked?.()) doPush(layer);
    else {
      queue.push({ kind: "push", layer });
      schedule();
    }
    return () => {
      const waiting = pending.indexOf(layer);
      if (waiting >= 0) {
        pending.splice(waiting, 1); // Back already popped it
        return changed();
      }
      const queued = queue.findIndex((o) => o.kind !== "pop" && o.layer === layer);
      if (queued >= 0) {
        queue.splice(queued, 1); // closed before it got its entry: nothing to pop
        return changed();
      }
      const at = stack.indexOf(layer);
      if (at < 0) return;
      stack.splice(at, 1);
      changed();
      if (path() !== layer.path || !ours()) return; // navigated over: the entry stays, onPop steps over it
      hold();
      queue.push({ kind: "pop", n: 1 + layer.extra, search: search(), restoration: layer.restoration });
      schedule();
    };
  }

  return {
    /** Listen now: popstate listeners run in the order they were added, and ours has to be before the router's. */
    bind,
    open,
    /** Run `fn` once no traversal of ours is on its way (at once when none is). */
    whenSettled(fn: () => void) {
      if (!busy && !queue.length) fn();
      else settled.push(fn);
    },
    /** A traversal of ours (a layer's or the unsaved-form guard's own entry popped) is on its way: it is not the person's Back. */
    traversing: () => busy !== null,
    /** An overlay (a layer without marks of its own) is open. */
    hasOverlay: () => [...stack, ...pending, ...queue.flatMap((o) => (o.kind === "pop" ? [] : [o.layer]))].some((l) => !l.state),
    /** Hears layers come and go. */
    onChange(fn: () => void) {
      watchers.add(fn);
      return () => void watchers.delete(fn);
    },
  };
}
