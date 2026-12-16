// Which of the two account forms is open.
import { accountCopy } from "@/features/account/copy";
import { withNext } from "@/features/roles/landing";
import { routes } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";

const MODES = ["signUp", "signIn"] as const;

// The page to come back to goes along to the other form.
type Props = Readonly<{ current: (typeof MODES)[number]; next?: string }>;

export function ModeSwitch({ current, next }: Props) {
  const { label } = accountCopy.modes;
  return (
    <nav aria-label={label} className="mb-7 grid grid-cols-2 gap-1 rounded-control bg-sunken p-1">
      {MODES.map((mode) => (
        <PageLink
          key={mode}
          href={withNext(routes[mode], next)}
          aria-current={mode === current ? "page" : undefined}
          className="flex min-h-12 items-center justify-center rounded-control px-3 py-2 text-center text-note text-secondary hover:text-ink aria-[current=page]:bg-raised aria-[current=page]:font-semibold aria-[current=page]:text-link aria-[current=page]:shadow-card"
        >
          {accountCopy.modes[mode]}
        </PageLink>
      ))}
    </nav>
  );
}
