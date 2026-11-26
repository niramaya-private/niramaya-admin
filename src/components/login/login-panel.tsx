import { Icon, type IconName } from "@/components/app/icons";
import { Mark } from "@/components/art/mark";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";

const PARTS: { icon: IconName; label: string }[] = [
  { icon: "approvals", label: "login.orb_approvals" },
  { icon: "staff", label: "login.orb_staff" },
  { icon: "devices", label: "login.orb_devices" },
  { icon: "audit", label: "login.orb_audit" },
];

/**
 * The pine side of the sign in screen, flat and still. The four parts of the console light up one by one as the
 * sign in moves forward (`progress` 0 to 4), and all four hold on success (`done`).
 */
export function LoginPanel({ progress, done }: { progress: number; done: boolean }) {
  return (
    <div className="rail-surface relative flex h-full min-h-screen flex-col justify-between overflow-hidden px-64 py-64">
      <div className="flex items-center gap-10">
        <Mark size={34} />
        <span className="font-serif text-h3 font-medium leading-none">Niramaya</span>
      </div>
      <div className="max-w-[460px]">
        <h2 className="m-0 font-serif text-[44px] font-medium leading-[1.08] tracking-[-0.02em]">{t("login.hero_title")}</h2>
        <p className="m-0 mt-14 font-sans text-body text-rail-dim">{t("login.hero_sub")}</p>
        <ul className="m-0 mt-32 grid list-none grid-cols-2 gap-12 p-0">
          {PARTS.map((p, i) => {
            const lit = done || progress > i;
            return (
              <li
                key={p.label}
                className={cn(
                  "flex items-center gap-12 rounded-panel border-hair px-18 py-14 font-sans text-body-s transition-colors duration-hover ease-out",
                  lit ? "border-mint bg-rail-wash text-rail-ink" : "border-rail-wash bg-transparent text-rail-dim"
                )}
              >
                <span className={cn("grid h-[34px] w-[34px] flex-none place-items-center rounded-pill", lit ? "bg-mint text-on-bucket" : "bg-rail-wash text-rail-dim")}>
                  <Icon name={p.icon} size={16} />
                </span>
                {t(p.label)}
              </li>
            );
          })}
        </ul>
      </div>
      <span aria-hidden />
    </div>
  );
}
