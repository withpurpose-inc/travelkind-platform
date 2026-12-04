// What is known of something: each thing's name, and what it is.
import type { ReactNode } from "react";

type Detail = Readonly<{ term: string; value: ReactNode }>;

export function DetailsList({ details }: Readonly<{ details: ReadonlyArray<Detail> }>) {
  return (
    <dl className="grid gap-x-8 gap-y-5 wide:grid-cols-2">
      {details.map(({ term, value }, at) => (
        // Two questions may be worded alike, and the list is never reordered.
        <div key={at} className="min-w-0">
          <dt className="mb-1 text-caption font-semibold">{term}</dt>
          <dd className="text-small wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
