// What a placement is told apart by, on its page and on its card in the search:
// its reference and host, and where and how it is done.
import { referenceOf } from "@travelkind/core";
import type { ReactNode } from "react";

const CHIP = "rounded-pill bg-sunken px-3 py-1 text-caption font-semibold";

export function ReferenceLine({
  number,
  host,
  className = "",
}: Readonly<{ number: number; host: string; className?: string }>) {
  return (
    <p className={`text-note ${className}`}>
      <span className="font-semibold">{referenceOf(number)}</span> · {host}
    </p>
  );
}

// Nothing where neither was answered.
export function PlaceChips({
  place,
  mode,
  className,
}: Readonly<{ place: ReactNode; mode: ReactNode; className: string }>) {
  if (!place && !mode) return null;
  return (
    <p className={`flex flex-wrap gap-2 ${className}`}>
      {place && <span className={CHIP}>{place}</span>}
      {mode && <span className={CHIP}>{mode}</span>}
    </p>
  );
}
