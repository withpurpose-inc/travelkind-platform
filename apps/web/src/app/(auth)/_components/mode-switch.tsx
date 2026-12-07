// Which of the two account forms is open.
import { accountCopy } from "@/features/account/copy";
import { routes } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";

const MODES = ["signUp", "signIn"] as const;

export function ModeSwitch({ current }: Readonly<{ current: (typeof MODES)[number] }>) {
  const { label } = accountCopy.modes;
  return (
    <nav aria-label={label} className="mb-7 grid grid-cols-2 gap-1 rounded-control bg-sunken p-1">
      {MODES.map((mode) => (
        <PageLink
          key={mode}
          href={routes[mode]}
          aria-current={mode === current ? "page" : undefined}
          className="flex min-h-12 items-center justify-center rounded-control px-3 py-2 text-center text-note text-secondary hover:text-ink aria-[current=page]:bg-raised aria-[current=page]:font-semibold aria-[current=page]:text-link aria-[current=page]:shadow-card"
        >
          {accountCopy.modes[mode]}
        </PageLink>
      ))}
    </nav>
  );
}
