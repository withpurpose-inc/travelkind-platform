// How to reach the Volunteer, for a reader who may know it.
import { HandoffLink } from "@/ui/handoff-link";
import { PADDED_PANEL } from "@/ui/surface";

type Props = Readonly<{
  email: string;
  // What it is headed, and why the reader has it.
  words: Readonly<{ title: string; note: string }>;
}>;

export function ContactCard({ email, words }: Props) {
  return (
    <div className={PADDED_PANEL}>
      <h2 className="mb-2 text-small font-semibold">{words.title}</h2>
      <HandoffLink href={`mailto:${email}`} className="tap-target text-small text-link underline">
        {email}
      </HandoffLink>
      <p className="mt-1 text-caption">{words.note}</p>
    </div>
  );
}
