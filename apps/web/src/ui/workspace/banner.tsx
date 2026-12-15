// Something about the whole page that its reader should know before the rest:
// what stands in the way, and where to go to clear it.
import type { ReactNode } from "react";
import { PageLink } from "../page-link";
import { TONES, type Tone } from "./tones";

type Props = Readonly<{
  tone: Tone;
  title: string;
  children: ReactNode;
  action?: Readonly<{ href: string; label: string }>;
}>;

export function Banner({ tone, title, children, action }: Props) {
  return (
    <section
      aria-label={title}
      className={`rise-in mb-5 flex flex-wrap items-center justify-between gap-4 rounded-panel px-5 py-4 text-note ${TONES[tone]}`}
    >
      <div className="min-w-0 flex-1 basis-72">
        <h2 className="mb-1 font-semibold">{title}</h2>
        <p>{children}</p>
      </div>
      {action && (
        <PageLink
          href={action.href}
          prefetch={false}
          className="tap-target font-semibold underline"
        >
          {action.label}
        </PageLink>
      )}
    </section>
  );
}
