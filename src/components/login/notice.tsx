"use client";

import * as React from "react";

import { t } from "@/i18n";

export interface AuthNotice {
  title: string;
  fix?: string;
  /** Nothing the person types will help: they are blocked, not mistaken. */
  terminal?: boolean;
}

/**
 * The error notice for sign in.
 *
 * An error is a bordered panel, not coloured text: colour alone never carries
 * meaning, and a wall of red on a cream page reads as a crash. `--alert` is used
 * for the dot and the label only. Every notice names the fix, and `role="alert"`
 * announces it the moment it appears. It is focusable so a blocked person lands
 * on it.
 */
export const Notice = React.forwardRef<HTMLDivElement, { notice: AuthNotice }>(function Notice({ notice }, ref) {
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      aria-live="assertive"
      className="rounded-notice border-hair border-rule-2 bg-ink-wash px-22 py-18 focus-visible:outline-focus focus-visible:outline-[2.5px] focus-visible:outline-offset-[3px]"
    >
      <div className="mb-6 flex items-center gap-8">
        <span aria-hidden className="inline-block h-12 w-12 rounded-pill bg-alert" />
        <span className="font-num text-label uppercase text-alert">{notice.terminal ? t("login.blocked") : t("login.did_not_work")}</span>
      </div>
      <p className="m-0 font-sans text-body-s font-semibold text-ink">{notice.title}</p>
      {notice.fix ? <p className="m-0 mt-4 font-sans text-caption text-dim-2">{notice.fix}</p> : null}
    </div>
  );
});
