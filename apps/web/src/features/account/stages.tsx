// Where a sign-in has got to: the address, the code sent to it, and for whoever
// has one, the second step. Only the second step's own page names it: before
// then nobody is told whose account has one.
import { Steps, type Step } from "@/ui/steps";
import { accountCopy } from "./copy";

const ORDER = ["email", "code", "secondStep"] as const;

type Stage = (typeof ORDER)[number];

const stateOf = (at: number, current: number): Step["state"] => {
  if (at === current) return "current";
  return at < current ? "done" : "upcoming";
};

export function SignInStages({ at }: Readonly<{ at: Stage }>) {
  const { done, email, code } = accountCopy.stages;
  const titles = { email, code, secondStep: accountCopy.secondStep.title };
  const shown = at === "secondStep" ? ORDER : ORDER.slice(0, -1);
  const current = ORDER.indexOf(at);
  return (
    <div className="mb-7">
      <Steps
        across
        done={done}
        steps={shown.map((stage, index) => ({
          title: titles[stage],
          state: stateOf(index, current),
        }))}
      />
    </div>
  );
}
