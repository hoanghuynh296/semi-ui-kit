// TEMPORARY probe (113y), never committed to the final branch.
(function () {
  var m = /[?&]kb=(\w+)/.exec(location.search); if (m) { localStorage.removeItem("nokb"); localStorage.removeItem("nopan"); if (m[1] === "nokb") localStorage.setItem("nokb", "1"); if (m[1] === "nopan") localStorage.setItem("nopan", "1"); }
  var vv = window.visualViewport, running = false, samples = [], t0 = 0, label = "", evs = [];
  var box = document.createElement("div");
  box.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:2147483647;font:9px/1.15 monospace;background:rgba(255,255,0,.92);color:#000;pointer-events:none;white-space:pre;padding:2px;max-height:45vh;overflow:hidden";
  function ready() { document.body.appendChild(box); }
  if (document.body) ready(); else document.addEventListener("DOMContentLoaded", ready);
  function r(x) { return x == null ? "-" : Math.round(x * 10) / 10; }
  function snap(tag) {
    var m = document.querySelector('[aria-modal="true"]') || document.querySelector('[data-semi-chat][role="dialog"]');
    var head = document.querySelector('[data-modal-head]') || document.querySelector('[data-semi-chat] header');
    var a = document.activeElement;
    var mr = m && m.getBoundingClientRect(), hr = head && head.getBoundingClientRect(), ar = a && a !== document.body && a.getBoundingClientRect();
    var bd = m && m.parentElement && m.parentElement.getBoundingClientRect();
    return { t: Math.round(performance.now() - t0), e: tag || "", vt: r(vv.offsetTop), vh: r(vv.height), vp: r(vv.pageTop), sy: r(window.scrollY), ih: window.innerHeight, ch: document.documentElement.clientHeight,
      mt: mr && r(mr.top), mb: mr && r(mr.bottom), ht: hr && r(hr.top), at: ar && r(ar.top), ab: ar && r(ar.bottom), bt: bd && r(bd.top), bb: bd && r(bd.bottom),
      kb: m && m.closest("[data-semi-kb-screen]") ? 1 : (m && m.hasAttribute("data-semi-kb-screen") ? 1 : 0), el: a ? a.tagName + (a.getAttribute("aria-label") ? "[" + a.getAttribute("aria-label").slice(0, 12) + "]" : "") : "" };
  }
  function send() {
    var s = samples.slice();
    var out = label + "\n" + "t   e        vt   vh   vp   sy  ih  mt   mb   ht   at   ab   bt   bb  kb\n" + s.map(function (o) {
      return [o.t, o.e, o.vt, o.vh, o.vp, o.sy, o.ih, o.mt, o.mb, o.ht, o.at, o.ab, o.bt, o.bb, o.kb].join(" ");
    }).join("\n");
    try { navigator.sendBeacon("http://localhost:4751/log", out); } catch (e) {}
    // on-screen summary: distinct consecutive changes only
    var lines = [], prev = "";
    s.forEach(function (o) { var k = [o.vt, o.vh, o.sy, o.mt, o.mb, o.ht, o.at].join("|"); if (k !== prev) { lines.push([o.t, o.e, "vt" + o.vt, "vh" + o.vh, "sy" + o.sy, "mt" + o.mt, "mb" + o.mb, "ht" + o.ht, "at" + o.at].join(" ")); prev = k; } });
    box.textContent = label + " n=" + s.length + "\n" + lines.slice(0, 40).join("\n");
    box.style.top = (vv.offsetTop) + "px";
  }
  function start(why) {
    if (running) return; running = true; samples = []; t0 = performance.now(); label = why + " " + (document.activeElement ? document.activeElement.tagName : "") + " ua=" + (/iPhone/.test(navigator.userAgent) ? "iPhone" : "other");
    samples.push(snap("start"));
    (function loop() { samples.push(snap("")); if (performance.now() - t0 < 1500) requestAnimationFrame(loop); else { running = false; send(); } })();
  }
  function ev(name) { return function () { if (running) samples.push(snap(name)); }; }
  document.addEventListener("focusin", function () { start("focusin"); }, true);
  document.addEventListener("touchstart", function (e) { if (!running) start("touch"); else samples.push(snap("touch")); }, true);
  vv.addEventListener("resize", ev("vvR")); vv.addEventListener("scroll", ev("vvS"));
  window.addEventListener("scroll", ev("winS"), true);
  window.__probeStart = start;
})();
