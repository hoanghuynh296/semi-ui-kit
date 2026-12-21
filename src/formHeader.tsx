"use client";

// Internal (not exported from index): a form's actions on a phone (below md). The header of its dialog (Modal) or the
// title row of its screen holds two empty slots; FormActions finds them in the DOM and draws Back and Submit in them.
import React, { useId, useLayoutEffect, useState, type RefObject } from "react";

/** A header's place for a form's actions: `lead` before the title, `actions` at its end. Drawn only while filled
 * (styles/base-global.css). */
export function FormHeaderSlot({ place }: { place: "lead" | "actions" }) {
  return <div data-form-header={place} />;
}

export type FormHeader = {
  lead: HTMLElement | null;
  actions: HTMLElement;
  /** The header has its own way out (the screen's ‹, the dialog's ×). */
  back: boolean;
  /** The form the submit button belongs to, from outside it. */
  formId?: string;
};

/** The header of the dialog `el` is in, else the title row of its page. A page's only on a screen of its own: `screen`
 * (it creates something and can be left), or with a back button; never on a two-column page. */
function headerOf(el: HTMLElement, screen: boolean): { row: Element; back: boolean } | null {
  const dialog = el.closest('[role="dialog"], [role="alertdialog"]');
  if (dialog) {
    const row = dialog.querySelector("[data-modal-head]");
    return row && { row, back: Boolean(row.querySelector("[data-modal-close]")) };
  }
  if (el.closest('[data-page-layout="two-column"]')) return null;
  const rows = (scope: Element | null) => [...(scope?.querySelectorAll("[data-page-title-row]") ?? [])].find((r) => !r.closest('[role="dialog"]') && r.getClientRects().length);
  const row = rows(el.closest("[data-page-column], [data-page-layout]")) ?? rows(el.closest("[data-shell-container]"));
  if (!row) return null;
  // a form in a box of its own that scrolls or clips (a preview, a panel) is not the screen's: its row stays with it
  for (let box = el.parentElement; box && !box.contains(row); box = box.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(box).overflow)) return null;
  const back = Boolean(row.querySelector("[data-shell-back]"));
  return screen || back ? { row, back } : null;
}

/** `ref` is on what FormActions renders in place. One form per header: the first one. */
export function useFormHeader(ref: RefObject<HTMLElement | null>, on: boolean, screen: boolean): FormHeader | null {
  const id = useId();
  const [header, setHeader] = useState<FormHeader | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const found = on && el ? headerOf(el, screen) : null;
    const actions = found?.row.querySelector<HTMLElement>('[data-form-header="actions"]');
    if (!found || !actions || (actions.dataset.owner ?? id) !== id) return setHeader(null);
    actions.dataset.owner = id;
    const form = el!.closest("form");
    if (form && !form.id) form.id = `semi-form${id}`;
    const next = { lead: found.row.querySelector<HTMLElement>('[data-form-header="lead"]'), actions, back: found.back, formId: form?.id };
    setHeader((now) => (now && now.actions === next.actions && now.lead === next.lead && now.back === next.back && now.formId === next.formId ? now : next));
  });
  const actions = header?.actions;
  useLayoutEffect(() => {
    if (!actions) return;
    actions.dataset.owner = id;
    return () => {
      delete actions.dataset.owner;
    };
  }, [actions, id]);
  return header;
}
