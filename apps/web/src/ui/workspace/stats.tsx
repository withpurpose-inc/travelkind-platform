// A few numbers at a glance, each leading to what it counts.
import { PageLink } from "../page-link";
import { SURFACE } from "../surface";

type Stat = Readonly<{ label: string; value: number; href: string }>;

// Side by side as far as they fit: written out whole, so that the stylesheet has them.
const COLUMNS: Readonly<Record<number, string>> = {
  2: "roomy:grid-cols-2",
  3: "roomy:grid-cols-3",
  4: "roomy:grid-cols-4",
};

export function Stats({ label, stats }: Readonly<{ label: string; stats: ReadonlyArray<Stat> }>) {
  return (
    <ul
      aria-label={label}
      className={`rise-in mt-5 grid gap-3 ${COLUMNS[stats.length] ?? "roomy:grid-cols-3"}`}
    >
      {stats.map((stat) => (
        <li key={stat.label}>
          <PageLink
            href={stat.href}
            prefetch={false}
            className={`lift flex h-full flex-col px-5 py-4 ${SURFACE}`}
          >
            <strong className="text-title font-medium leading-heading">{stat.value}</strong>
            <span className="text-note text-secondary">{stat.label}</span>
          </PageLink>
        </li>
      ))}
    </ul>
  );
}
