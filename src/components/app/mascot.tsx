import Image from "next/image";

/** Nirmaya, the clinic mascot. Used only where an illustration belongs: login, empty states, the idle prompt. */
export type MascotState = "idle" | "listening" | "thinking" | "working" | "done" | "confirm" | "concerned" | "error" | "sleeping" | "speaking";

export function Mascot({ state = "idle", size = 72, className }: { state?: MascotState; size?: number; className?: string }) {
  return <Image src={`/nirmaya/nirmaya-${state}.svg`} alt="" width={size} height={size} unoptimized className={className} />;
}
