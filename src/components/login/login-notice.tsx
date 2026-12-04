"use client";

import * as React from "react";

import { t } from "@/i18n";
import { cn, FOCUS_RING } from "@/lib/utils";

export interface LoginError {
  title: string;
  fix?: string;
  /** Nothing the person types will help: they are blocked, not mistaken. */
  terminal?: boolean;
}

/**
 * The sign-in error notice, drawn as the Sorted sign-in notice is: an ink-bordered panel with an
 * ink-wash fill and a mono label, never coloured text. `--alert` is used for the dot and the label
 * only. Every notice names the fix, `role="alert"` announces it the moment it appears, and it is
 * focusable so a blocked person lands on it.
 */
export const LoginNotice = React.forwardRef<HTMLDivElement, { error: LoginError }>(
  function LoginNotice({ error }, ref) {
    return (
      <div
        ref={ref}
        tabIndex={-1}
        role="alert"
        aria-live="assertive"
        className={cn("rounded-notice border-panel border-ink bg-ink-wash px-22 py-18", FOCUS_RING)}
      >
        <div className="mb-6 flex items-center gap-8">
          <span aria-hidden className="inline-block h-12 w-12 rounded-pill bg-alert" />
          <span className="font-sans text-caption font-medium text-alert">
            {error.terminal ? t("login.blocked") : t("login.did_not_work")}
          </span>
        </div>
        <p className="m-0 font-sans text-body-s font-semibold text-ink">{error.title}</p>
        {error.fix ? <p className="m-0 mt-4 font-sans text-caption text-dim-2">{error.fix}</p> : null}
      </div>
    );
  }
);
