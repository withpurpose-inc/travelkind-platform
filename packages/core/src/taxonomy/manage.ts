// Admin keeping the lists of terms, and everyone reading what is offered now
// (docs/03 §4). Every change is kept, as the wording's are.
import type { AuditLog } from "../audit";
import { FIELD_TYPE_RULES, type Choice, type Problem, type TaxonomyKind } from "../content";
import type { Actor, Role } from "../identity";
import { isRecordId, unlessStale, type Transaction, type TransactionContext } from "../ports";
import { choiceOf } from "./apply";
import { keyFor } from "./key";
import type { Term } from "./model";
import { mayManageTaxonomy } from "./policy";
import type { TermRepository } from "./repository";

type Dependencies = Readonly<{
  transaction: Transaction;
  terms: TermRepository;
  audit: AuditLog<Role>;
}>;

export type TermProblem =
  | Extract<Problem, "too_long" | "not_one_line" | "unreadable_characters">
  | "required"
  | "duplicate";

// The term as it was shown, and so the version a change is based on.
export type ShownTerm = Readonly<{ id: string; version: number }>;

export type TermListed =
  Readonly<{ outcome: "listed"; terms: ReadonlyArray<Term> }> | Readonly<{ outcome: "denied" }>;

export type TermAdded =
  | Readonly<{ outcome: "added"; term: Term }>
  | Readonly<{ outcome: "invalid"; problem: TermProblem }>
  | Readonly<{ outcome: "stale" | "denied" }>;

export type TermChanged =
  | Readonly<{ outcome: "changed"; term: Term }>
  // It already stood so.
  | Readonly<{ outcome: "unchanged" | "none" | "stale" | "denied" }>
  | Readonly<{ outcome: "invalid"; problem: TermProblem }>;

const LABEL_RULES = FIELD_TYPE_RULES.short_text;

// What was typed as a label, or what is wrong with it.
function labelOf(typed: string): Readonly<{ label: string } | { problem: TermProblem }> {
  const label = LABEL_RULES.read(typed);
  if (typeof label !== "string") return { problem: "required" };
  const problem = LABEL_RULES.problem(label);
  if (problem) return { problem: problem as TermProblem };
  return { label };
}

const sameWords = (one: string, other: string) => one.toLowerCase() === other.toLowerCase();

export function manageTaxonomy({ transaction, terms, audit }: Dependencies) {
  const allowed = (actor: Actor | undefined): actor is Actor =>
    actor !== undefined && mayManageTaxonomy(actor, undefined);

  const record = (context: TransactionContext, actor: Actor, action: string, term: Term) =>
    audit.record(context, {
      actorRole: "admin",
      actorUserId: actor.userId,
      action: `taxonomy.${action}`,
      entityType: "taxonomy_term",
      entityId: term.id,
      after: { kind: term.kind, key: term.key, label: term.label, retired: term.retired },
    });

  // Changes the term Admin was shown, as the new state says.
  const change = (
    actor: Actor | undefined,
    shown: ShownTerm,
    action: "term_renamed" | "term_retired" | "term_restored",
    next: (read: Term) => Readonly<{ label: string; retired: boolean }> | TermChanged,
  ): Promise<TermChanged> => {
    if (!allowed(actor)) return Promise.resolve({ outcome: "denied" });
    return unlessStale(
      transaction.run<TermChanged>(async (context) => {
        const read = isRecordId(shown.id) ? await terms.find(context, shown.id) : undefined;
        if (!read) return { outcome: "none" };
        if (read.version !== shown.version) return { outcome: "stale" };
        const made = next(read);
        if ("outcome" in made) return made;
        const others = (await terms.list(context, read.kind)).filter(({ id }) => id !== read.id);
        const clash = others.some((one) => !one.retired && sameWords(one.label, made.label));
        if (clash) return { outcome: "invalid", problem: "duplicate" };
        const term = await terms.change(context, read, made, actor.userId);
        await record(context, actor, action, term);
        return { outcome: "changed", term };
      }),
    );
  };

  return {
    // What is offered now, for a filter or a form: the terms not retired.
    async active(kind: TaxonomyKind): Promise<ReadonlyArray<Choice>> {
      const all = await transaction.run((context) => terms.list(context, kind));
      return all.filter(({ retired }) => !retired).map(choiceOf);
    },
    async list(actor: Actor | undefined, kind: TaxonomyKind): Promise<TermListed> {
      if (!allowed(actor)) return { outcome: "denied" };
      return {
        outcome: "listed",
        terms: await transaction.run((context) => terms.list(context, kind)),
      };
    },
    async add(actor: Actor | undefined, kind: TaxonomyKind, typed: string): Promise<TermAdded> {
      if (!allowed(actor)) return { outcome: "denied" };
      const read = labelOf(typed);
      if ("problem" in read) return { outcome: "invalid", problem: read.problem };
      return unlessStale(
        transaction.run<TermAdded>(async (context) => {
          const held = await terms.list(context, kind);
          if (held.some((one) => !one.retired && sameWords(one.label, read.label))) {
            return { outcome: "invalid", problem: "duplicate" };
          }
          const key = keyFor(read.label, new Set(held.map((one) => one.key)));
          const term = await terms.add(context, { kind, key, label: read.label }, actor.userId);
          // Another term of the same words was added in the same moment.
          if (!term) return { outcome: "stale" };
          await record(context, actor, "term_added", term);
          return { outcome: "added", term };
        }),
      );
    },
    async rename(actor: Actor | undefined, shown: ShownTerm, typed: string): Promise<TermChanged> {
      if (!allowed(actor)) return { outcome: "denied" };
      const read = labelOf(typed);
      if ("problem" in read) return { outcome: "invalid", problem: read.problem };
      return change(actor, shown, "term_renamed", (term) =>
        term.label === read.label
          ? { outcome: "unchanged" }
          : { label: read.label, retired: term.retired },
      );
    },
    retire: (actor: Actor | undefined, shown: ShownTerm) =>
      change(actor, shown, "term_retired", (term) =>
        term.retired ? { outcome: "unchanged" } : { label: term.label, retired: true },
      ),
    restore: (actor: Actor | undefined, shown: ShownTerm) =>
      change(actor, shown, "term_restored", (term) =>
        term.retired ? { label: term.label, retired: false } : { outcome: "unchanged" },
      ),
  };
}
