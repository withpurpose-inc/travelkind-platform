// The one thing to do next, set apart from the rest of the page.
import { ACTION_STYLE } from "../action-style";
import { PageLink } from "../page-link";

type Props = Readonly<{
  eyebrow: string;
  title: string;
  body: string;
  action: Readonly<{ href: string; label: string }>;
}>;

export function ActionPanel({ eyebrow, title, body, action }: Props) {
  return (
    <section className="rise-in flex flex-wrap items-center justify-between gap-6 rounded-panel border border-l-4 border-line border-l-action bg-raised p-6 shadow-card">
      <div className="min-w-0 flex-1 basis-72">
        <p className="mb-2 text-eyebrow font-semibold uppercase tracking-eyebrow text-link">
          {eyebrow}
        </p>
        <h2 className="mb-2 text-lead font-medium leading-subheading tracking-subheading">
          {title}
        </h2>
        <p className="max-w-102.5 text-note">{body}</p>
      </div>
      <PageLink href={action.href} prefetch={false} className={ACTION_STYLE}>
        <span>{action.label}</span>
        <span aria-hidden="true">→</span>
      </PageLink>
    </section>
  );
}
