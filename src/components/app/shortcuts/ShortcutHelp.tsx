"use client";

import * as React from "react";

import type { Platform } from "@/lib/shortcuts";
import { Modal } from "@/components/app/primitives";
import { Keycaps } from "./Keycaps";
import type { ListedShortcut } from "./ShortcutProvider";

/** Always documented, though the palette handles them itself rather than through the registry. */
const PALETTE_KEYS: ListedShortcut[] = [
  {
    keys: ["arrowdown", "arrowup"],
    description: "Move through the results",
    group: "In the command palette",
  },
  { keys: ["enter"], description: "Open the highlighted result", group: "In the command palette" },
  {
    keys: ["mod+enter"],
    description: "Search transactions for what you typed",
    group: "In the command palette",
  },
  { keys: ["escape"], description: "Close it", group: "In the command palette" },
];

const GROUP_ORDER = ["General", "Go to"];

/**
 * The `?` overlay: every shortcut registered right now, by group.
 *
 * Read from the registry when it opens rather than written out by hand, so it
 * lists exactly what this page answers to (the Transactions list keys only
 * appear on Transactions) and cannot drift from what the keys really do.
 */
export function ShortcutHelp({
  open,
  onClose,
  list,
  platform,
}: {
  open: boolean;
  onClose: () => void;
  list: () => ListedShortcut[];
  platform: Platform;
}) {
  const groups = React.useMemo(() => {
    if (!open) return [];
    const byGroup = new Map<string, ListedShortcut[]>();
    for (const item of [...list(), ...PALETTE_KEYS]) {
      byGroup.set(item.group, [...(byGroup.get(item.group) ?? []), item]);
    }
    const rank = (name: string) => {
      const i = GROUP_ORDER.indexOf(name);
      return i === -1 ? GROUP_ORDER.length : i;
    };
    return Array.from(byGroup.entries())
      .map(([name, items], index) => ({ name, items, index }))
      .sort((a, b) => rank(a.name) - rank(b.name) || a.index - b.index);
  }, [open, list]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="Shortcuts pause while you are typing in a field, so they never get in the way of a search."
      className="max-w-[780px]"
    >
      <div className="md:columns-2 md:gap-x-32">
        {groups.map((group) => {
          const headingId = `shortcut-group-${group.name.toLowerCase().replace(/[^a-z]+/g, "-")}`;
          return (
            <section
              key={group.name}
              aria-labelledby={headingId}
              className="mb-26 min-w-0 break-inside-avoid"
            >
              <h3 id={headingId} className="m-0 mb-4 font-sans text-body-s font-semibold text-ink">
                {group.name}
              </h3>
              <dl className="m-0">
                {group.items.map((item) => (
                  <div
                    key={`${item.keys.join(",")}-${item.description}`}
                    className="flex items-center justify-between gap-14 border-t border-rule py-10 first:border-t-0"
                  >
                    <dt className="min-w-0 text-body-s text-ink">{item.description}</dt>
                    <dd className="m-0 flex-none">
                      <Keycaps keys={item.keys} platform={platform} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })}
      </div>
    </Modal>
  );
}
