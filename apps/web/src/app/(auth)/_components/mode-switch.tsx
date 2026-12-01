// Which of the two account forms is open.
import { accountCopy } from "@/features/account/copy";
import { routes } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";

const MODES = ["signUp", "signIn"] as const;

export function ModeSwitch({ current }: Readonly<{ current: (typeof MODES)[number] }>) {
  const { label } = accountCopy.modes;
  return (
    <nav aria-label={label} className="mb-7 flex flex-wrap gap-x-5 border-b border-line">
      {MODES.map((mode) => (
        <PageLink
          key={mode}
          href={routes[mode]}
          aria-current={mode === current ? "page" : undefined}
          className="flex min-h-12 flex-1 items-center justify-center border-b-3 border-transparent py-3 text-center text-note text-secondary aria-[current=page]:border-link aria-[current=page]:font-semibold aria-[current=page]:text-link"
        >
          {accountCopy.modes[mode]}
        </PageLink>
      ))}
    </nav>
  );
}
