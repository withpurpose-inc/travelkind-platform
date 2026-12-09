// What was decided of each submission, and what was said: the message the Host
// has, and the note that stayed with Admin, which is shown as no one else's.
import type { PlacementSubmission } from "@travelkind/core";
import { formatMoment } from "@/ui/day";
import { Card } from "@/ui/workspace/card";
import { reviewCopy } from "./copy";

const { review } = reviewCopy;

function Said({
  title,
  tone,
  children,
}: Readonly<{ title: string; tone: "private" | "shared"; children: string }>) {
  const look = tone === "private" ? "bg-sunken" : "border-l-4 border-l-action";
  return (
    <div className={`mt-3 rounded-control p-4 ${look}`}>
      <h4 className="mb-1 text-caption font-semibold">{title}</h4>
      <p className="text-small whitespace-pre-line">{children}</p>
    </div>
  );
}

// The latest first. Those with no decision and nothing said have no part here.
export function ReviewOutcome({
  submissions,
}: Readonly<{ submissions: ReadonlyArray<PlacementSubmission> }>) {
  const decided = submissions.filter((each) => each.decision);
  if (decided.length === 0) return null;
  return (
    <Card title={review.outcome}>
      <ul className="grid gap-5">
        {decided.map(({ id, decision, decidedAt, messageToHost, internalNote }) => (
          <li key={id}>
            <p className="text-small font-semibold">{review.decisions[decision!]}</p>
            {decidedAt && <p className="text-caption">{formatMoment(decidedAt)}</p>}
            {messageToHost && (
              <Said title={review.messageSeen} tone="shared">
                {messageToHost}
              </Said>
            )}
            {internalNote && (
              <Said title={review.noteOnly} tone="private">
                {internalNote}
              </Said>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
