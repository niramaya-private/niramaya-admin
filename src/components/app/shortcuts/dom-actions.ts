"use client";

/**
 * What a shortcut does to the page once it is on screen: press a toast's Undo,
 * focus the page's search box.
 */

/**
 * Presses the follow-up (Undo) on the newest toast offering one. Returns false when no toast
 * is offering it, so the key falls through and nothing pretends to have
 * happened. The button click is the real path: it runs the same handler and
 * dismisses the toast, so the offer cannot be taken twice.
 */
export function pressLatestUndo(): boolean {
  const offers = document.querySelectorAll<HTMLButtonElement>("[data-toast-action]");
  const latest = offers[offers.length - 1];
  if (!latest) return false;
  latest.click();
  return true;
}

/**
 * Focuses the page's main search box: one marked `data-primary-search`, else
 * the first visible search field in `<main>`. False when the page has none.
 */
export function focusPageSearch(): boolean {
  const root = document.querySelector("main") ?? document.body;
  const marked = root.querySelector<HTMLInputElement>("[data-primary-search]");
  const field =
    marked ??
    Array.from(root.querySelectorAll<HTMLInputElement>('input[type="search"]')).find(
      (el) => !el.disabled && el.getClientRects().length > 0
    );
  if (!field) return false;
  field.focus();
  field.select?.();
  return true;
}
