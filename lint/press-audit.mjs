// Press feedback measured on the rendered page (DESIGN_SYSTEM.md §4g "Every pressable reacts"). pressAudit() runs in the
// page (Playwright page.evaluate): it only uses browser globals, no imports and no closures. It finds every enabled,
// visible pressable (button, a[href], summary, [role=button|tab|menuitem|option|switch|checkbox|radio|…], a label of a
// checkbox / radio) and reports the ones that no `:active` rule of the page's CSS changes (scale, fill, border, colour,
// opacity, shadow, outline): a control that does nothing while it is pressed.
//
//   const missing = await page.evaluate(pressAudit, { scope: "body" });  // [{ tag, role, name, cls, semi }]
//
// An element opts out with `data-press="none"` (a splitter, a drag handle, a scroll area whose own children react) and
// the audit never reports an element inside `[inert]`, a disabled one, or one taller / wider than the page's own
// scroller (a full-screen backdrop, which is a dismiss target, not a control).

/**
 * @param {{ scope?: string, selector?: string }} [opts]
 * @returns {{ tag: string, role: string, name: string, cls: string, semi: string }[]}
 */
export function pressAudit(opts) {
  const o = opts || {};
  const scope = document.querySelector(o.scope || "body") || document.body;
  const selector = o.selector || "button, a[href], summary, [role=button], [role=tab], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], [role=switch], [role=checkbox], [role=radio], [role=link], label:has(> input[type=checkbox], > input[type=radio])";
  const VISUAL = /^(scale|translate|transform|background|background-color|border|border-color|border-\w+-color|color|opacity|box-shadow|outline|outline-color|fill|stroke|text-decoration|filter)$/;

  // every `:active` rule that changes something you can see, as a selector with the `:active` taken out
  /** @type {string[]} */
  const rules = [];
  const walk = (list, parent) => {
    for (const r of Array.from(list)) {
      if (r.type === 1) {
        let sel = r.selectorText;
        if (parent && sel.includes("&")) sel = sel.replace(/&/g, `:is(${parent})`);
        else if (parent) sel = `:is(${parent}) ${sel}`;
        if (/(?<!\\):active(?![\w-])/.test(sel)) {
          let visual = false;
          for (let i = 0; i < r.style.length; i++) if (VISUAL.test(r.style[i])) visual = true;
          if (visual || (r.cssRules && r.cssRules.length)) {
            const ACTIVE = /(?<!\\):active(?![\w-])/g;
            rules.push(sel.replace(ACTIVE, ":not(:not(*))"));
            // `X:active > *` (the content of a pressed item settles): X is pressable too
            for (const m of sel.matchAll(ACTIVE)) {
              let end = m.index + 7;
              let depth = 0;
              while (end < sel.length && (depth > 0 || !/[\s>+~,]/.test(sel[end]))) {
                if (sel[end] === "(") depth++;
                else if (sel[end] === ")") depth--;
                end++;
              }
              if (end < sel.length) rules.push(sel.slice(0, end).replace(ACTIVE, ":not(:not(*))"));
            }
          }
        }
        if (r.cssRules && r.cssRules.length) walk(r.cssRules, sel);
      } else if (r.cssRules) {
        // @media / @layer / @supports (a `motion-safe:` rule sits in @media (prefers-reduced-motion: no-preference))
        if (r.type === 4 && /prefers-reduced-motion:\s*reduce/.test(r.conditionText || r.media?.mediaText || "")) continue;
        walk(r.cssRules, parent);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      walk(sheet.cssRules, "");
    } catch {
      /* a cross-origin sheet */
    }
  }
  const safe = (el, sel) => {
    try {
      return el.matches(sel);
    } catch {
      return false;
    }
  };
  const reacts = (el) => {
    // the element, or one of its three nearest ancestors (a press on the inner button is a press on the row: `:active` bubbles)
    for (let n = el, d = 0; n && n !== document.body && d < 4; n = n.parentElement, d++) for (const sel of rules) if (safe(n, sel)) return true;
    // `group-active:` on a child: the pressable is the `.group`, a descendant of it reacts
    if (el.classList.contains("group")) for (const sel of rules) try { if (el.querySelector(sel)) return true; } catch { /* skip */ }
    return false;
  };

  const out = [];
  for (const el of Array.from(scope.querySelectorAll(selector))) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.closest("[inert], [data-press=none]") || el.matches("[data-press=none]")) continue;
    if (el.matches(":disabled, [aria-disabled=true]")) continue;
    if (el.tagName === "LABEL" && el.querySelector("input:disabled")) continue;
    if (el.tagName === "A" && el.closest("[data-prose], [data-markdown]")) continue; // a link inside running text is text
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") continue;
    if (r.width >= innerWidth - 2 && r.height >= innerHeight - 2) continue; // a backdrop
    if (reacts(el)) continue;
    const label = el.getAttribute("aria-label") || (el.textContent || "").trim().slice(0, 40);
    out.push({
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute("role") || "",
      name: label,
      cls: (el.getAttribute("class") || "").split(/\s+/).slice(0, o.classes || 6).join(" "),
      semi: el.closest("[data-semi]")?.getAttribute("data-semi") || "",
    });
  }
  return out;
}
