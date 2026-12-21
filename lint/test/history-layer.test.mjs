// historyLayer core (#379): a layer owns one history entry; run against a fake browser history (async go, popstate).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHistoryLayers } from "../../src/historyLayerCore.ts";

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
/** Longer than the core waits for an owner to close after the user's Back. */
const decided = () => tick(90);

// A browser history: `go` is async, `popstate` runs the capture listeners first and can be stopped there.
function fake(entries = [{ state: null, path: "/list", search: "" }], start = 0) {
  let i = start;
  const listeners = [];
  // what the browser says of its own animation of a popstate (`visual`; absent = it cannot tell) and the pointer
  const ua = { visual: undefined, coarse: false };
  const emit = (type, detail) => {
    let stopped = false;
    const event = { type, detail, ...(type === "popstate" && ua.visual !== undefined ? { hasUAVisualTransition: ua.visual } : {}), stopImmediatePropagation: () => (stopped = true) };
    for (const capture of [true, false])
      for (const l of listeners)
        if (!stopped && l.type === type && l.capture === capture) l.f(event);
  };
  const win = {
    location: { get pathname() { return entries[i].path; }, get search() { return entries[i].search; } },
    history: {
      get state() { return entries[i].state; },
      get length() { return entries.length; },
      scrollRestoration: "auto",
      pushState(state, _t, url) {
        entries.splice(i + 1);
        const u = url ? new URL(url, "http://x") : null;
        entries.push({ state, path: u ? u.pathname : entries[i].path, search: u ? u.search : entries[i].search });
        i++;
      },
      replaceState(state, _t, url) {
        entries[i].state = state;
        if (url) Object.assign(entries[i], { path: new URL(url, "http://x").pathname, search: new URL(url, "http://x").search });
      },
      go(n) { setTimeout(() => { const to = i + n; if (to < 0 || to >= entries.length) return; i = to; emit("popstate"); }, 0); },
      back() { win.history.go(-1); },
    },
    matchMedia: (query) => ({ matches: query === "(pointer: coarse)" && ua.coarse }),
    addEventListener(type, f, capture = false) { listeners.push({ type, f, capture }); },
    navigation: { addEventListener: (_type, f) => told.push(f) },
  };
  const told = [];
  const write = (s) => { entries[i].search = s; emit("urlchange"); };
  // what the kit's writeSearch does
  const filter = (s, mode, mark) => {
    if (mode === "push") { win.history.pushState(mark ? { [mark]: true } : null, "", `${entries[i].path}${s}`); emit("urlpush", mark); }
    else win.history.replaceState(null, "", `${entries[i].path}${s}`); // drops what the entry had
    emit("urlchange");
  };
  // what an app's router does: a push of its own, no event the kit hears
  const navigate = (path) => win.history.pushState({ next: 1 }, "", path);
  // the router's popstate listener: what it hears of the kit's traversals
  const heard = [];
  const layers = createHistoryLayers({ win, write, urlEvent: "urlchange", pushEvent: "urlpush", marks: ["__semiUnsavedGuard"] });
  const router = () => win.addEventListener("popstate", () => heard.push(entries[i].path + entries[i].search));
  const go = async (n) => { win.history.go(n); await tick(); };
  // the same history, a new document: what a reload or a restored tab leaves
  const reload = () => fake(entries, i);
  const rewritten = () => told.forEach((f) => f({ navigationType: "replace" }));
  return { ua, entries, win, layers, filter, navigate, back: () => go(-1), forward: () => go(1), go, at: () => i, heard, router, reload, rewritten, path: () => entries[i].path };
}

/** A layer whose owner closes it on Back, as a dialog does. */
function owned(h, name, closed, marks) {
  const layer = {};
  layer.release = h.layers.open(() => (closed.push(name), layer.release()), marks);
  return layer;
}

test("opens one entry and closing by hand pops it, keeping the filters", async () => {
  const h = fake();
  const closed = [];
  const release = h.layers.open(() => closed.push("a"));
  assert.equal(h.entries.length, 2);
  h.filter("?f.a=1", "replace");
  release();
  await tick(20);
  assert.equal(h.at(), 0);
  assert.equal(h.win.location.search, "?f.a=1");
  assert.deepEqual(closed, []);
  // no stale forward entry that is a stop: Forward is not reachable as a layer, the next push starts clean
  h.layers.open(() => {});
  assert.equal(h.entries.length, 2);
});

test("Back closes the layer once and keeps the filters", async () => {
  const h = fake();
  const closed = [];
  owned(h, "a", closed);
  h.filter("?f.a=1", "replace");
  await h.back();
  assert.deepEqual(closed, ["a"]);
  assert.equal(h.win.location.search, "?f.a=1");
  assert.equal(h.at(), 0);
});

test("StrictMode: open, release, open again leaves one entry and one live layer", async () => {
  const h = fake();
  const closed = [];
  const r1 = h.layers.open(() => closed.push("1"));
  r1();
  owned(h, "2", closed);
  await tick(30);
  assert.equal(h.at(), 1, "one entry above the page");
  assert.equal(h.entries.length, 2, "no stale forward entry");
  await h.back();
  assert.deepEqual(closed, ["2"]);
  assert.equal(h.at(), 0);
});

test("a close followed at once by an open (fast reopen) does not leave a stale entry", async () => {
  const h = fake();
  const r1 = h.layers.open(() => {});
  h.filter("?f.a=1", "replace");
  r1();
  const closed = [];
  owned(h, "b", closed); // before the pop settled
  await tick(30);
  assert.equal(h.at(), 1);
  assert.equal(h.entries.length, 2);
  assert.equal(h.win.location.search, "?f.a=1");
  await h.back();
  assert.deepEqual(closed, ["b"]);
  assert.equal(h.at(), 0);
});

test("two layers closing in one tick pop both and write back the current query", async () => {
  const h = fake();
  const r1 = h.layers.open(() => {});
  const r2 = h.layers.open(() => {});
  assert.equal(h.entries.length, 3);
  h.filter("?f.a=1&f.a=2", "replace");
  r2();
  r1();
  await tick(30);
  assert.equal(h.at(), 0);
  assert.equal(h.win.location.search, "?f.a=1&f.a=2");
});

test("stacked layers: Back closes the top one only", async () => {
  const h = fake();
  const closed = [];
  owned(h, "1", closed);
  owned(h, "2", closed);
  await h.back();
  assert.deepEqual(closed, ["2"]);
  assert.equal(h.at(), 1);
  await h.back();
  assert.deepEqual(closed, ["2", "1"]);
  assert.equal(h.at(), 0);
});

test("a filter pushed while the layer is open: Back undoes it first, closing by hand pops every entry", async () => {
  const h = fake();
  const closed = [];
  owned(h, "a", closed);
  h.filter("?f.a=1", "push");
  h.filter("?f.a=1&f.a=2", "push");
  assert.equal(h.entries.length, 4);
  await h.back();
  assert.deepEqual(closed, [], "the layer stays");
  assert.equal(h.win.location.search, "?f.a=1");
  await h.back();
  assert.deepEqual(closed, [], "the layer stays");
  assert.equal(h.win.location.search, "");
  await h.back();
  assert.deepEqual(closed, ["a"]);
  assert.equal(h.at(), 0);

  const g = fake();
  const release = g.layers.open(() => {});
  g.filter("?f.a=1", "push");
  g.filter("?f.a=1&f.a=2", "push");
  release();
  await tick(30);
  assert.equal(g.at(), 0, "back on the page's own entry");
  assert.equal(g.win.location.search, "?f.a=1&f.a=2");
});

test("Forward after Back over a pushed filter keeps the layer and puts the filter back (#399)", async () => {
  const h = fake();
  const closed = [];
  owned(h, "a", closed);
  h.filter("?f.a=1", "push");
  h.filter("?f.a=1&f.a=2", "replace"); // a write on the pushed entry drops its state: it is noted again
  await h.back();
  await h.forward();
  assert.deepEqual(closed, []);
  assert.equal(h.win.location.search, "?f.a=1&f.a=2");

  const g = fake();
  const shut = [];
  owned(g, "a", shut);
  g.filter("?f.a=1", "push");
  g.filter("?f.a=1&f.a=2", "push");
  await g.go(-2);
  assert.deepEqual(shut, [], "back on the layer's own entry");
  await g.go(2);
  assert.deepEqual(shut, []);
  await g.back();
  await g.back();
  await g.back();
  assert.deepEqual(shut, ["a"]);
  assert.equal(g.at(), 0);
});

test("marks left in history.state by an earlier load do not keep a new layer open (#399)", async () => {
  // open a sheet, reload (the entry keeps its state, ids start over), open a sheet, Back
  const before = fake();
  before.layers.open(() => {});
  before.filter("?f.a=1", "push");
  const old = before.entries.slice(1).map((e) => e.state);
  for (const state of old) {
    const h = fake();
    h.entries[0].state = state;
    const closed = [];
    owned(h, "a", closed);
    assert.equal(h.win.history.state.__semiAbove, undefined, "the entry below's note is not copied");
    await h.back();
    assert.deepEqual(closed, ["a"]);
  }
});

test("leaving the route: the layer's entry is not a Back stop", async () => {
  const h = fake();
  const release = h.layers.open(() => {});
  h.navigate("/other");
  release(); // the sheet unmounts with its page
  await tick(10);
  assert.equal(h.win.location.pathname, "/other");
  assert.equal(h.entries.length, 3);
  await h.back(); // onto the layer's entry: stepped over
  await tick(10);
  assert.equal(h.at(), 0);
  assert.equal(h.win.location.pathname, "/list");
});

test("a layer released before it got its entry pushes and pops nothing", async () => {
  const h = fake();
  const r1 = h.layers.open(() => {});
  r1(); // pop queued
  const r2 = h.layers.open(() => {}); // push queued behind it
  r2();
  await tick(30);
  assert.equal(h.at(), 0);
  assert.equal(h.entries.length, 2, "one stale forward entry from r1 at most, never a layer");
});

test("an owner that does not close keeps its entry, and Back asks it again", async () => {
  const h = fake();
  let asked = 0;
  h.layers.open(() => asked++); // busy: nothing closes
  await h.back();
  await decided();
  assert.equal(h.at(), 1, "back on the layer's entry");
  assert.equal(h.entries.length, 2, "no new entry");
  await h.back();
  await decided();
  assert.equal(asked, 2);
  assert.equal(h.at(), 1);
});

test("an owner that asks with a dialog: the dialog stacks on the entry the owner got back", async () => {
  const h = fake();
  const closed = [];
  let confirm;
  const form = { release: undefined };
  form.release = h.layers.open(() => {
    closed.push("form");
    confirm = owned(h, "confirm", closed);
  });
  await h.back();
  await decided();
  assert.equal(h.at(), 2, "page, form, confirm");
  await h.back(); // the dialog: cancel
  await decided();
  assert.deepEqual(closed, ["form", "confirm"]);
  assert.equal(h.at(), 1, "the form is still open with its entry");
  assert.ok(confirm);
  form.release();
  await tick(20);
  assert.equal(h.at(), 0);
});

test("agreed to discard: the dialog and the form close in one step", async () => {
  const h = fake();
  h.router();
  const form = {};
  const confirm = {};
  form.release = h.layers.open(() => (confirm.release = h.layers.open(() => {})));
  await h.back();
  await decided();
  h.heard.length = 0;
  confirm.release();
  form.release();
  await tick(20);
  assert.equal(h.at(), 0);
  assert.deepEqual(h.heard, [], "the router never hears the kit's own traversal");
});

// the router's push arrives while the layer's pop is still on its way (a link or router.push in the same handler)
for (const when of ["at once", "a task later"]) {
  test(`a navigation made while a layer closes (${when}) lands, with no step left behind`, async () => {
    const h = fake();
    h.router();
    const layer = owned(h, "a", []);
    layer.release();
    if (when === "a task later") await Promise.resolve();
    h.navigate("/other");
    await tick(30);
    assert.equal(h.path(), "/other");
    assert.deepEqual(h.entries.map((e) => e.path), ["/list", "/other"]);
    assert.equal(h.at(), 1);
    assert.deepEqual(h.heard, []);
    assert.equal(h.entries[1].state.__semiLayer, undefined);
    await h.back();
    assert.equal(h.path(), "/list");
    assert.equal(h.at(), 0);
  });
}

test("a navigation with a filter written in the layer: the old query does not come back over it", async () => {
  const h = fake();
  const layer = owned(h, "a", []);
  h.filter("?f.a=1", "replace");
  layer.release();
  h.navigate("/other");
  await tick(30);
  assert.equal(h.path(), "/other");
  assert.equal(h.win.location.search, "");
});

test("restoring a filter after our own traversal does not go through the router", async () => {
  const h = fake();
  const layer = owned(h, "a", []);
  h.filter("?f.a=1", "replace");
  // the router's patched replaceState lets a write that carries its state through, and takes any other as its own
  const written = [];
  const real = h.win.history.replaceState;
  h.win.history.replaceState = (state, t, url) => (written.push(state), real(state, t, url));
  h.entries[0].state = { __NA: true };
  layer.release();
  await tick(20);
  assert.equal(h.win.location.search, "?f.a=1");
  assert.deepEqual(written, [{ __NA: true }]);
});

test("something navigated over an open layer: its release pops nothing", async () => {
  const h = fake();
  const layer = owned(h, "a", []);
  h.navigate("/list?tab=2");
  layer.release();
  await tick(20);
  assert.equal(h.at(), 2);
  await h.back(); // onto the layer's old entry: stepped over
  await tick(20);
  assert.equal(h.at(), 0);
});

test("a step pushed by the kit (a record) over a layer is not popped with it", async () => {
  const h = fake();
  const layer = owned(h, "a", []);
  h.filter("?open=1", "push", "__semiRecordStep");
  layer.release();
  await tick(20);
  assert.equal(h.win.location.search, "?open=1");
  assert.equal(h.at(), 2);
});

test("a marked layer (the form guard) is not an overlay, and pops like one", async () => {
  const h = fake();
  const guard = owned(h, "guard", [], { __semiUnsavedGuard: true });
  assert.equal(h.layers.hasOverlay(), false);
  assert.equal(h.win.history.state.__semiUnsavedGuard, true);
  const sheet = owned(h, "sheet", []);
  assert.equal(h.layers.hasOverlay(), true);
  sheet.release();
  guard.release();
  let ran = false;
  h.layers.whenSettled(() => (ran = true));
  assert.equal(ran, false);
  await tick(20);
  assert.equal(ran, true);
  assert.equal(h.at(), 0);
  assert.equal(h.entries[0].state?.__semiUnsavedGuard, undefined);
});

test("popping does not restore the page's scroll, and gives the setting back", async () => {
  const h = fake();
  const layer = owned(h, "a", []);
  assert.equal(h.win.history.scrollRestoration, "manual");
  layer.release();
  await tick(20);
  assert.equal(h.win.history.scrollRestoration, "auto");
});

// ——— a reload, or a restored tab, on an entry a layer pushed (W2: every Back shows a change) ———

test("reload with a layer open: its entry is left at once, the filters stay, Forward turns straight back", async () => {
  const g = fake([{ state: null, path: "/before", search: "" }, { state: { app: 1 }, path: "/list", search: "" }], 1);
  owned(g, "a", []);
  g.filter("?f.a=1", "replace");
  const r = g.reload();
  r.router();
  r.layers.bind();
  await tick(20);
  assert.equal(r.at(), 1);
  assert.deepEqual(r.heard, [], "the router hears nothing of it");
  assert.equal(r.win.location.search, "?f.a=1");
  assert.deepEqual(r.win.history.state, { app: 1 }, "the app's own state is untouched");
  assert.equal(r.win.history.scrollRestoration, "auto");
  await r.forward();
  await tick(20);
  assert.equal(r.at(), 1, "not a stop");
  await r.back();
  assert.equal(r.path(), "/before", "one Back leaves the page");
});

test("reload with stacked layers and a form guard: all of their entries are left in one go", async () => {
  const h = fake();
  owned(h, "guard", [], { __semiUnsavedGuard: true });
  owned(h, "sheet", []);
  owned(h, "confirm", []);
  h.filter("?f.a=1", "replace"); // drops the mark: the entry is noted instead
  assert.equal(h.win.history.state.__semiLayer, undefined);
  const r = h.reload();
  r.layers.bind();
  await tick(40);
  assert.equal(r.at(), 0);
  assert.equal(r.win.location.search, "?f.a=1");
  assert.equal(r.win.history.state?.__semiUnsavedGuard, undefined);
  assert.equal(r.win.history.scrollRestoration, "auto");
});

test("reload: a write made while the entry is left lands on the page's own one", async () => {
  const h = fake();
  owned(h, "guard", [], { __semiUnsavedGuard: true });
  const r = h.reload();
  r.layers.bind();
  r.win.history.replaceState({ ...r.win.history.state, app: 2 }, "", "/list?tab=2"); // as a router does on hydration
  await tick(20);
  assert.equal(r.at(), 0);
  assert.equal(r.win.location.search, "?tab=2");
  assert.deepEqual(r.win.history.state, { app: 2 }, "without the gone layer's marks");
});

test("reload: a router that patches the history while writes are held does not loop or lose writes", async () => {
  const h = fake();
  owned(h, "a", []);
  const r = h.reload();
  r.layers.bind();
  // Next's mount effect: its patch keeps the functions it found (ours, holding) and calls them from then on
  const found = r.win.history.replaceState;
  let calls = 0;
  r.win.history.replaceState = (state, t, url) => {
    assert.ok(++calls < 20, "the replay feeds itself");
    found.call(r.win.history, state, t, url);
  };
  r.win.history.replaceState({ app: 1 }, "", "/list?tab=1");
  await tick(20);
  assert.equal(r.at(), 0);
  assert.deepEqual(r.win.history.state, { app: 1 });
  r.win.history.replaceState({ app: 2 }, "", "/list?tab=2"); // and the ones after
  assert.equal(r.win.location.search, "?tab=2");
});

test("reload: a layer open from the start gets one entry, over the page's own", async () => {
  const h = fake();
  owned(h, "a", []);
  const r = h.reload();
  const closed = [];
  owned(r, "b", closed);
  await tick(30);
  assert.equal(r.at(), 1);
  assert.equal(r.entries.length, 2);
  await r.back();
  assert.deepEqual(closed, ["b"]);
  assert.equal(r.at(), 0);
});

test("reload on a filter pushed over a layer: it is a step of its own and stays", async () => {
  const h = fake();
  owned(h, "a", []);
  h.filter("?f.a=1", "push");
  const r = h.reload();
  r.layers.bind();
  await tick(20);
  assert.equal(r.at(), 2);
  await r.back(); // the filter is undone, the layer's entry under it stepped over
  await tick(20);
  assert.equal(r.at(), 0);
  assert.equal(r.win.location.search, "");
});

test("reload on a layer's entry whose URL the app moved elsewhere: Back from it shows a change, so it stays", async () => {
  const h = fake();
  owned(h, "a", []);
  h.win.history.replaceState(h.win.history.state, "", "/other");
  const r = h.reload();
  r.layers.bind();
  await tick(30);
  assert.equal(r.at(), 1);
  assert.equal(r.path(), "/other");
  await r.back();
  assert.equal(r.path(), "/list");
  await r.forward();
  await tick(20);
  assert.equal(r.path(), "/other", "an ordinary entry by now");
});

test("reload with nothing under the entry: it is left as it is", async () => {
  const r = fake([{ state: { __semiLayer: "old-1" }, path: "/list", search: "" }]);
  r.layers.bind();
  let ran = false;
  r.layers.whenSettled(() => (ran = true));
  assert.equal(ran, true, "nothing is held back");
});

test("an app's own rewrite of the layer's entry is noted again, so a reload still knows it", async () => {
  const h = fake();
  owned(h, "a", []);
  h.win.history.replaceState({ next: 1 }, ""); // router.refresh()
  h.rewritten();
  await tick();
  assert.equal(h.win.history.state.__semiAbove.depth, 0);
  const r = h.reload();
  r.layers.bind();
  await tick(20);
  assert.equal(r.at(), 0);
});

// X4: a Back the browser has already animated closes with no exit animation of ours
async function closedAs(setup) {
  const h = fake();
  setup(h.ua);
  const how = [];
  h.layers.open((info) => how.push(info.instant));
  await h.back();
  return how;
}

test("Back with hasUAVisualTransition true is instant, whatever the pointer", async () => {
  assert.deepEqual(await closedAs((ua) => ((ua.visual = true), (ua.coarse = false))), [true]);
});

test("Back with hasUAVisualTransition false animates, also on a touch screen", async () => {
  assert.deepEqual(await closedAs((ua) => ((ua.visual = false), (ua.coarse = true))), [false]);
});

test("Back where the browser cannot tell: instant on a touch screen, animated with a mouse", async () => {
  assert.deepEqual(await closedAs((ua) => (ua.coarse = true)), [true]);
  assert.deepEqual(await closedAs((ua) => (ua.coarse = false)), [false]);
});
