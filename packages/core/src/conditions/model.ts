// The Host conditions, and the versions of them (docs/03 §1). The words of a
// version never change: a new version is made instead.
export type ConditionsVersion = Readonly<{
  id: string;
  // Moves on each change of which is current, so that a stale one is refused.
  version: number;
  label: string;
  // Plain text, shown as text and never as markup.
  body: string;
  publishedAt: Date;
  // The one a Host is asked to accept.
  isCurrent: boolean;
}>;

export type ConditionsDraft = Readonly<Pick<ConditionsVersion, "label" | "body" | "isCurrent">>;
