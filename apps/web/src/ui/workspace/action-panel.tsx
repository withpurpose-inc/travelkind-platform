// The one thing to do next, set apart from the rest of the page.
import { ACTION_STYLE } from "../action-style";
import { EYEBROW_LOOK } from "../eyebrow";
import { PageLink } from "../page-link";
import { PANEL } from "../surface";

type Props = Readonly<{
  eyebrow: string;
  title: string;
  body: string;
  action: Readonly<{ href: string; label: string }>;
}>;

export function ActionPanel({ eyebrow, title, body, action }: Props) {
  return (
    <section
      className={`rise-in flex flex-wrap items-center justify-between gap-6 border-l-4 border-l-action p-6 ${PANEL}`}
    >
      <div className="min-w-0 flex-1 basis-72">
        <p className={`mb-2 text-eyebrow ${EYEBROW_LOOK}`}>{eyebrow}</p>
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
