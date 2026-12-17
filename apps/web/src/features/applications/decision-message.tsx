// What the Host told the Volunteer with their decision, as they wrote it.
import { PADDED_PANEL } from "@/ui/surface";

type Props = Readonly<{ title: string; message: string; className?: string }>;

export const DecisionMessage = ({ title, message, className = "" }: Props) => (
  <section aria-labelledby="decision-message" className={`${className} ${PADDED_PANEL}`}>
    <h2 id="decision-message" className="mb-2 text-small font-semibold">
      {title}
    </h2>
    <p className="text-note whitespace-pre-wrap">{message}</p>
  </section>
);
