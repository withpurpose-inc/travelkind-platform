// The top of a workspace page: where it is, what it is, and what it is for.
import type { ReactNode } from "react";
import { Eyebrow } from "../eyebrow";

type Props = Readonly<{ eyebrow: string; title: string; intro?: string; aside?: ReactNode }>;

export function PageHeader({ eyebrow, title, intro, aside }: Props) {
  return (
    <header className="rise-in mb-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="max-w-152.5 text-heading font-medium leading-heading tracking-heading wide:text-title">
          {title}
        </h1>
        {intro && <p className="mt-3 max-w-152.5 text-small">{intro}</p>}
      </div>
      {aside}
    </header>
  );
}
