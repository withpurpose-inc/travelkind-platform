// Where a sign-in has got to: the address, the code sent to it, and for whoever
// has one, the second step. Only the second step's own page names it: before
// then nobody is told whose account has one.
import { Steps, stepsAt } from "@/ui/steps";
import { accountCopy } from "./copy";

const ORDER = ["email", "code", "secondStep"] as const;

type Stage = (typeof ORDER)[number];

export function SignInStages({ at }: Readonly<{ at: Stage }>) {
  const { done, email, code } = accountCopy.stages;
  const titles = { email, code, secondStep: accountCopy.secondStep.title };
  const shown = at === "secondStep" ? ORDER : ORDER.slice(0, -1);
  return (
    <div className="mb-7">
      <Steps
        across
        done={done}
        steps={stepsAt(
          shown.map((stage) => titles[stage]),
          ORDER.indexOf(at),
        )}
      />
    </div>
  );
}
