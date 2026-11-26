"use client";
import { t } from "@/i18n";
import { Icon } from "@/components/app/icons";
import { RailPopover } from "./Popover";

/** The one discreet place that says what Niramaya is and is not: an info button beside Sign out that opens four short lines. */
export function AboutButton() {
  return (
    <RailPopover label={t("about.title")} className="w-[300px] p-18"
      trigger={({ ref, open, toggle }) => (
        <button ref={ref} type="button" onClick={toggle} aria-haspopup="dialog" aria-expanded={open} aria-label={t("about.open")} title={t("about.open")}
          className="tap grid h-[34px] w-[34px] flex-none place-items-center rounded-pill border-hair border-rule bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-rail-wash">
          <Icon name="info" size={15} />
        </button>
      )}>
      {() => (
        <>
          <p className="m-0 font-serif text-h4 text-ink">{t("about.title")}</p>
          <ul className="m-0 mt-12 flex list-none flex-col gap-8 p-0 font-sans text-caption leading-[1.5] text-dim-2">
            {[1, 2, 3, 4].map((n) => <li key={n}>{t(`about.l${n}`)}</li>)}
          </ul>
          <p className="m-0 mt-12 border-t-hair border-rule pt-10 font-sans text-caption text-dim-2">v{process.env.NEXT_PUBLIC_APP_VERSION}</p>
        </>
      )}
    </RailPopover>
  );
}
