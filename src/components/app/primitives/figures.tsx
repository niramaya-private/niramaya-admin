import * as React from "react";

import { cn } from "@/lib/utils";

/** A labelled sub-figure. Used under the primary figure and in stat strips. */
export function Stat({
  label,
  value,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <span className="block font-sans text-caption text-dim-2">{label}</span>
      <span className="money mt-2 block text-body">{value}</span>
    </div>
  );
}
