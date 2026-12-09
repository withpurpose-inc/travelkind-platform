// What Admin reads of the Host organisations (docs/04): all of them, and each
// with its answers and its signature. Nothing here changes any.
import type { Form, FormRepository } from "../content";
import { holdsRole, type Actor } from "../identity";
import {
  ORGANISATION_STATUSES,
  type Agreement,
  type AgreementRepository,
  type Organisation,
  type OrganisationRepository,
  type OrganisationStatus,
} from "../organisation";
import { pageQuery, toPage, type Page, type Transaction, isRecordId } from "../ports";
import type { manageWording } from "../wording";
import { retiredAnswers, type RetiredAnswer } from "./retired";

type Dependencies = Readonly<{
  transaction: Transaction;
  organisations: OrganisationRepository;
  agreements: AgreementRepository;
  forms: FormRepository;
  // The form as Hosts see it, with the wording Admin has set.
  wording: Pick<ReturnType<typeof manageWording>, "form">;
}>;

export type OrganisationDetail = Readonly<{
  organisation: Organisation;
  agreement?: Agreement;
  form: Form;
  retired: ReadonlyArray<RetiredAnswer>;
}>;

export type OrganisationCounts = Readonly<Record<OrganisationStatus, number>>;

export function organisationDirectory({
  transaction,
  organisations,
  agreements,
  forms,
  wording,
}: Dependencies) {
  return {
    // Nothing for anyone but Admin.
    async list(actor: Actor | undefined, page: number): Promise<Page<Organisation> | undefined> {
      if (!holdsRole(actor, "admin")) return undefined;
      const rows = await transaction.run((context) =>
        organisations.listPage(context, pageQuery(page)),
      );
      return toPage(rows, page);
    },
    // The organisations the IDs name. Nothing for anyone but Admin.
    async named(
      actor: Actor | undefined,
      ids: ReadonlyArray<string>,
    ): Promise<ReadonlyArray<Organisation> | undefined> {
      if (!holdsRole(actor, "admin")) return undefined;
      return transaction.run((context) => organisations.findMany(context, [...new Set(ids)]));
    },
    // How many are in each status, none among them. Nothing for anyone but Admin.
    async counts(actor: Actor | undefined): Promise<OrganisationCounts | undefined> {
      if (!holdsRole(actor, "admin")) return undefined;
      const found = await transaction.run((context) => organisations.countByStatus(context));
      return Object.fromEntries(
        ORGANISATION_STATUSES.map((status) => [status, found[status] ?? 0]),
      ) as OrganisationCounts;
    },
    // Nothing for anyone but Admin, or for an ID that is none, or names nothing.
    async detail(actor: Actor | undefined, id: string): Promise<OrganisationDetail | undefined> {
      if (!holdsRole(actor, "admin") || !isRecordId(id)) return undefined;
      const form = await wording.form("organisation_details");
      return transaction.run(async (context) => {
        const organisation = await organisations.find(context, { kind: "admin" }, id);
        if (!organisation) return undefined;
        const published = await forms.published(context, form.key);
        return {
          organisation,
          agreement: await agreements.latest(context, id),
          form,
          retired: retiredAnswers(organisation.details, form, published),
        };
      });
    },
  };
}
