// Reading the forms as Hosts see them, and Admin changing their wording.
import type { AuditLog } from "../audit";
import { currentForm, FIELD_TYPE_RULES, type Form, type FormKey, type Wording } from "../content";
import type { Actor, Role } from "../identity";
import { StaleWriteError, type Transaction, type TransactionContext } from "../ports";
import { withWording } from "./apply";
import {
  PARTS_OF,
  type EditableWording,
  type WordingOverride,
  type WordingPart,
  type WordingProblem,
  type WordingTarget,
  type WordingValues,
} from "./model";
import { mayChangeWording } from "./policy";
import type { WordingRepository } from "./repository";

type Dependencies = Readonly<{
  transaction: Transaction;
  wording: WordingRepository;
  audit: AuditLog<Role>;
}>;

// What Admin sent: each piece as typed, and the version of the override it was
// shown with (0 where there was none).
export type WordingEdit = Readonly<{
  target: WordingTarget;
  version: number;
  typed: Readonly<Partial<Record<WordingPart, string>>>;
}>;

export type WordingChange =
  | Readonly<{ outcome: "changed" | "unchanged" | "none" | "stale" | "denied" }>
  // The label can't be left empty.
  | Readonly<{ outcome: "invalid"; part: WordingPart; problem: WordingProblem }>;

export type EditableSection = Readonly<{
  section: EditableWording;
  fields: ReadonlyArray<EditableWording>;
}>;

export type EditableForm =
  | Readonly<{ outcome: "listed"; sections: ReadonlyArray<EditableSection> }>
  | Readonly<{ outcome: "denied" }>;

// A label and a prompt are a line, and guidance is a few.
const RULES_OF: Readonly<
  Record<WordingPart, (typeof FIELD_TYPE_RULES)[keyof typeof FIELD_TYPE_RULES]>
> = {
  label: FIELD_TYPE_RULES.short_text,
  prompt: FIELD_TYPE_RULES.short_text,
  guidance: FIELD_TYPE_RULES.long_text,
};

// The most characters each piece may have, for the form that sends it.
export const WORDING_LIMITS: Readonly<Record<WordingPart, number | undefined>> = {
  label: RULES_OF.label.maxLength,
  prompt: RULES_OF.prompt.maxLength,
  guidance: RULES_OF.guidance.maxLength,
};

// The default wording of a section or a field of a form in code.
function defaultsOf({ formKey, target, targetKey }: WordingTarget): Wording | undefined {
  const form = currentForm(formKey);
  if (target === "section") return form.sections.find(({ key }) => key === targetKey)?.wording;
  return form.sections.flatMap(({ fields }) => fields).find(({ key }) => key === targetKey)
    ?.wording;
}

const same = (one: WordingValues, other: WordingValues) =>
  (Object.keys(RULES_OF) as WordingPart[]).every((part) => one[part] === other[part]);

type Read =
  Readonly<{ values: WordingValues }> | Readonly<{ part: WordingPart; problem: WordingProblem }>;

// What was typed as the wording it means: a piece left blank, or the same as the
// default, keeps the default. Only the label is needed.
function read({ target, typed }: WordingEdit, defaults: Wording): Read {
  const values: Partial<Record<WordingPart, string>> = {};
  for (const part of PARTS_OF[target.target]) {
    const rules = RULES_OF[part];
    const entry = rules.read(typed[part]);
    // The text rules read a blank as nothing.
    if (typeof entry !== "string") {
      if (part === "label") return { part, problem: "required" };
      continue;
    }
    const problem = rules.problem(entry);
    if (problem) return { part, problem };
    if (entry !== defaults[part]) values[part] = entry;
  }
  return { values };
}

export function manageWording({ transaction, wording, audit }: Dependencies) {
  const by = (actor: Actor) => ({ actorRole: "admin", actorUserId: actor.userId }) as const;

  const forEdit = async (
    actor: Actor | undefined,
    { target, version }: Pick<WordingEdit, "target" | "version">,
    values: (defaults: Wording) => Read,
    action: "wording.changed" | "wording.reset",
  ): Promise<WordingChange> => {
    if (!actor || !mayChangeWording(actor, undefined)) return { outcome: "denied" };
    const defaults = defaultsOf(target);
    if (!defaults) return { outcome: "none" };
    const next = values(defaults);
    if ("part" in next) return { outcome: "invalid", ...next };
    try {
      return await transaction.run(async (context): Promise<WordingChange> => {
        const existing = await wording.find(context, target);
        if ((existing?.version ?? 0) !== version) return { outcome: "stale" };
        if (same(existing ?? {}, next.values)) return { outcome: "unchanged" };
        const saved = existing
          ? await wording.change(context, existing, next.values, actor.userId)
          : await wording.add(context, target, next.values, actor.userId);
        // Someone added one in the same moment.
        if (!saved) return { outcome: "stale" };
        await record(context, actor, action, saved);
        return { outcome: "changed" };
      });
    } catch (error) {
      if (error instanceof StaleWriteError) return { outcome: "stale" };
      throw error;
    }
  };

  const record = (
    context: TransactionContext,
    actor: Actor,
    action: string,
    saved: WordingOverride,
  ) =>
    audit.record(context, {
      ...by(actor),
      action,
      entityType: "content_override",
      entityId: saved.id,
      after: { form: saved.formKey, target: saved.target, key: saved.targetKey },
    });

  return {
    // The form as Hosts see it. Nobody's secret: the words are on every page that
    // asks the questions.
    async form(formKey: FormKey): Promise<Form> {
      const overrides = await transaction.run((context) => wording.list(context, formKey));
      return withWording(currentForm(formKey), overrides);
    },
    async editable(actor: Actor | undefined, formKey: FormKey): Promise<EditableForm> {
      if (!actor || !mayChangeWording(actor, undefined)) return { outcome: "denied" };
      const overrides = await transaction.run((context) => wording.list(context, formKey));
      const defaults = currentForm(formKey);
      const shown = withWording(defaults, overrides);
      const versionOf = (target: string, key: string) =>
        overrides.find((one) => one.target === target && one.targetKey === key)?.version ?? 0;
      const editable = (
        target: WordingTarget["target"],
        key: string,
        current: Wording,
        original: Wording,
      ): EditableWording => ({
        target: { formKey, target, targetKey: key },
        current,
        defaults: original,
        version: versionOf(target, key),
      });
      const sections = shown.sections.map((section, at) => ({
        section: editable("section", section.key, section.wording, defaults.sections[at].wording),
        fields: section.fields.map((field, index) =>
          editable("field", field.key, field.wording, defaults.sections[at].fields[index].wording),
        ),
      }));
      return { outcome: "listed", sections };
    },
    change: (actor: Actor | undefined, edit: WordingEdit) =>
      forEdit(actor, edit, (defaults) => read(edit, defaults), "wording.changed"),
    // Back to the default wording.
    reset: (actor: Actor | undefined, edit: Pick<WordingEdit, "target" | "version">) =>
      forEdit(actor, edit, () => ({ values: {} }), "wording.reset"),
  };
}
