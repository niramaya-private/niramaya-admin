"use client";

import * as React from "react";

import type { Platform } from "@/lib/shortcuts";
import { Helper, Modal } from "@/components/app/primitives";
import { t } from "@/i18n";
import { Keycaps } from "./Keycaps";
import type { ListedShortcut } from "./ShortcutProvider";

/** Always documented, though the palette handles them itself rather than through the registry. */
const paletteKeys = (): ListedShortcut[] => [
  { keys: ["arrowdown", "arrowup"], description: t("keys.pal_move"), group: t("keys.group_palette") },
  { keys: ["enter"], description: t("keys.pal_open"), group: t("keys.group_palette") },
  { keys: ["escape"], description: t("keys.pal_close"), group: t("keys.group_palette") },
];

const groupOrder = () => [t("keys.group_general"), t("keys.group_goto")];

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
    for (const item of [...list(), ...paletteKeys()]) {
      byGroup.set(item.group, [...(byGroup.get(item.group) ?? []), item]);
    }
    const rank = (name: string) => {
      const order = groupOrder();
      const i = order.indexOf(name);
      return i === -1 ? order.length : i;
    };
    return Array.from(byGroup.entries())
      .map(([name, items], index) => ({ name, items, index }))
      .sort((a, b) => rank(a.name) - rank(b.name) || a.index - b.index);
  }, [open, list]);

  return (
    <Modal open={open} onClose={onClose} title={t("keys.title")} className="max-w-[760px]">
      <div className="grid gap-x-32 gap-y-22 md:grid-cols-2">
        {groups.map((group) => {
          const headingId = `shortcut-group-${group.name.toLowerCase().replace(/[^a-z]+/g, "-")}`;
          return (
            <section key={group.name} aria-labelledby={headingId} className="min-w-0">
              <h3 id={headingId} className="m-0 mb-6 font-num text-label font-normal uppercase tracking-label text-dim">
                {group.name}
              </h3>
              <dl className="m-0">
                {group.items.map((item) => (
                  <div
                    key={`${item.keys.join(",")}-${item.description}`}
                    className="flex items-center justify-between gap-14 border-t border-rule py-8 first:border-t-0"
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
      <Helper className="mt-18">{t("keys.pause_note")}</Helper>
    </Modal>
  );
}
