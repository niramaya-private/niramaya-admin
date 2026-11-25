"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { Icon, type IconName } from "@/components/app/icons";
import { EmptyState, Modal } from "@/components/app/primitives";
import type { NavCount } from "@/components/app/shortcuts";

/**
 * The bell. It holds nothing that is not already true on the server: the counts of the three things
 * that need a person (approvals waiting for a second admin, emergency accesses to review, open
 * privacy requests), each a way to the screen that decides it. A count badge sits on the bell
 * while anything is waiting.
 */
const ITEMS: { count: NavCount; href: string; icon: IconName; text: string }[] = [
  { count: "approvals", href: "/approvals", icon: "approvals", text: "bell.approvals" },
  { count: "breakGlass", href: "/break-glass", icon: "breakglass", text: "bell.break_glass" },
  { count: "privacy", href: "/privacy", icon: "privacy", text: "bell.privacy" },
];

export function NotificationsBell({ counts, className }: { counts: Record<NavCount, number>; className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const waiting = ITEMS.filter((i) => counts[i.count] > 0);
  const total = waiting.reduce((sum, i) => sum + counts[i.count], 0);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={total > 0 ? t("bell.label_n", { n: total }) : t("bell.label")}
        className={cn(
          "relative grid h-44 w-44 flex-none place-items-center rounded-pill border-panel border-ink bg-transparent text-ink",
          "transition-colors duration-hover ease-out hover:bg-ink-wash",
          className
        )}
      >
        <Icon name="bell" size={18} />
        {total > 0 ? (
          <span
            aria-hidden
            className="absolute -right-4 -top-4 min-w-[20px] rounded-pill border-panel border-bg bg-ink px-4 text-center font-num text-micro leading-[16px] text-bg"
          >
            {total > 99 ? "99+" : total}
          </span>
        ) : null}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("bell.title")}
        description={total > 0 ? t("bell.waiting", { n: total }) : t("bell.none")}
        triggerRef={buttonRef}
        className="max-w-[500px]"
      >
        {waiting.length === 0 ? (
          <EmptyState icon="bell" className="py-10" title={t("bell.empty_title")} body={t("bell.empty_body")} />
        ) : (
          <ul className="-mx-10 m-0 flex list-none flex-col gap-2 p-0">
            {waiting.map((i) => (
              <li key={i.href}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push(i.href);
                  }}
                  className="grid w-full grid-cols-[40px_1fr_auto] items-center gap-14 rounded-[14px] bg-transparent px-10 py-12 text-left text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"
                >
                  <span aria-hidden className="grid h-[40px] w-[40px] place-items-center rounded-pill bg-ink-wash text-ink">
                    <Icon name={i.icon} size={18} />
                  </span>
                  <span className="min-w-0 text-body-s font-semibold">{t(i.text, { n: counts[i.count] })}</span>
                  <Icon name="chevronRight" size={14} className="text-dim-2" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  );
}
