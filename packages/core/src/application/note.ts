// What an Admin writes about an application that was sent, for Admin alone
// (docs/03 §3, journey D07a).
import { FIELD_TYPE_RULES, type Finding } from "../content";
import type { AuditLog } from "../audit";
import type { Actor, Role } from "../identity";
import { isRecordId, type Transaction } from "../ports";
import { recordNote } from "./history";
import type { SupportNote } from "./model";
import type { ApplicationRepository } from "./repository";
import { asAdmin } from "./within";

type Dependencies = Readonly<{
  transaction: Transaction;
  applications: ApplicationRepository;
  audit: AuditLog<Role>;
}>;

export type AddNoteResult =
  | Readonly<{ outcome: "added"; note: SupportNote }>
  // Blank, or longer than a note may be.
  | Readonly<{ outcome: "refused"; findings: ReadonlyArray<Finding> }>
  | Readonly<{ outcome: "denied" }>
  // No such application, or it is a draft: Admin reaches none.
  | Readonly<{ outcome: "none" }>;

const rules = FIELD_TYPE_RULES.long_text;

export function supportNotes({ transaction, applications, audit }: Dependencies) {
  return {
    async add(
      actor: Actor | undefined,
      applicationId: string,
      typed: string,
    ): Promise<AddNoteResult> {
      if (!actor) return { outcome: "denied" };
      return transaction.run<AddNoteResult>(async (context) => {
        const within = asAdmin(actor);
        if (!within) return { outcome: "denied" };
        const body = rules.read(typed);
        const problem = typeof body === "string" ? rules.problem(body) : "required";
        if (typeof body !== "string" || problem) {
          return {
            outcome: "refused",
            findings: [{ key: "note", problem: problem ?? "required" }],
          };
        }
        const found = isRecordId(applicationId)
          ? await applications.find(context, within.scope, applicationId)
          : undefined;
        if (!found) return { outcome: "none" };
        const note = await applications.addNote(context, {
          applicationId: found.id,
          adminUserId: actor.userId,
          body,
        });
        const by = { actorRole: "admin", actorUserId: actor.userId } as const;
        await recordNote(audit, context, by, found.id, note.id);
        return { outcome: "added", note };
      });
    },
  };
}
