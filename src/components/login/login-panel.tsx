import { Mark } from "@/components/art/mark";

/** The pine side of the sign in screen, flat and still: just the brand. */
export function LoginPanel() {
  return (
    <div className="rail-surface relative flex h-full min-h-screen flex-col justify-between overflow-hidden px-64 py-64">
      <div className="flex items-center gap-10">
        <Mark size={34} />
        <span className="font-serif text-h3 font-medium leading-none">Niramaya</span>
      </div>
    </div>
  );
}
