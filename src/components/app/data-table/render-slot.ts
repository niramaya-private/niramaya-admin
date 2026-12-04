import type * as React from "react";

/**
 * Renders a column's `header` or `cell`.
 *
 * NOT `flexRender`. TanStack's helper mounts a function slot as a React
 * COMPONENT, so its identity is the component type: a page that builds its
 * column list inline (a new arrow function on every render) unmounted and
 * remounted every cell on every render. Controls inside a cell lost focus
 * mid-choice, and a button was never still long enough to be clicked
 * reliably. Calling the slot as a plain function keeps the DOM stable
 * whatever the caller does with identity. The cost: a cell renderer must not
 * call hooks itself (render a component from it if one needs state).
 */
export function renderSlot<P>(slot: unknown, props: P): React.ReactNode {
  if (typeof slot === "function") return (slot as (p: P) => React.ReactNode)(props);
  return (slot ?? null) as React.ReactNode;
}
