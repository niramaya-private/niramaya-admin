"use client";
import { LANGUAGES, t, useLang, type Lang } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { RailPopover } from "./Popover";

/** The console's language: a globe with the current code in the rail footer, opening a small menu above it. */
export function LanguageMenu() {
  const { lang, setLang } = useLang();
  return (
    <RailPopover label={t("nav.language")} className="min-w-[160px]"
      trigger={({ ref, open, toggle }) => (
        <button ref={ref} type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={t("nav.language")} title={t("nav.language")}
          className="tap inline-flex h-[34px] flex-none items-center gap-4 rounded-pill border-hair border-rule bg-transparent px-10 font-sans text-caption font-semibold uppercase text-ink transition-colors duration-hover ease-out hover:bg-rail-wash">
          <Icon name="globe" size={14} />{lang}
        </button>
      )}>
      {(close) => (
        <ul role="menu" className="m-0 list-none p-0">
          {(Object.entries(LANGUAGES) as [Lang, string][]).map(([k, v]) => (
            <li key={k} role="none">
              <button type="button" role="menuitemradio" aria-checked={lang === k} onClick={() => { setLang(k); close(); }}
                className={cn("flex w-full items-center justify-between gap-12 rounded-[12px] bg-transparent px-12 py-8 text-left font-sans text-body-s text-ink transition-colors duration-hover ease-out hover:bg-ink-wash", lang === k && "font-semibold")}>
                {v}{lang === k && <Icon name="check" size={14} className="text-pine-2" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </RailPopover>
  );
}
