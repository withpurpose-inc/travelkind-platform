// A form's buttons that each do something different with what was typed: which
// was pressed is sent under the name they share.
import { PendingButton } from "./pending-button";

type Choice<Intent extends string> = Readonly<{
  intent: Intent;
  words: string;
  // Its look, from ui/action-style.
  look: string;
}>;

type Props<Intent extends string> = Readonly<{
  name: string;
  pendingLabel: string;
  choices: ReadonlyArray<Choice<Intent>>;
}>;

export function IntentButtons<Intent extends string>({
  name,
  pendingLabel,
  choices,
}: Props<Intent>) {
  return (
    <div className="grid gap-3">
      {choices.map(({ intent, words, look }) => (
        <PendingButton
          key={intent}
          name={name}
          value={intent}
          pendingLabel={pendingLabel}
          className={`${look} justify-center`}
        >
          {words}
        </PendingButton>
      ))}
    </div>
  );
}
