// What Admin reads of the Host organisations (docs/04): all of them, and each
// with its answers and its signature. Nothing here changes any.
import { z } from "zod";
import { currentForm, type Form, type FormRepository } from "../content";
import { holdsRole, type Actor } from "../identity";
import {
  type Agreement,
  type AgreementRepository,
  type Organisation,
  type OrganisationRepository,
} from "../organisation";
import { pageQuery, toPage, type Page, type Transaction } from "../ports";
import { retiredAnswers, type RetiredAnswer } from "./retired";

type Dependencies = Readonly<{
  transaction: Transaction;
  organisations: OrganisationRepository;
  agreements: AgreementRepository;
  forms: FormRepository;
}>;

export type OrganisationDetail = Readonly<{
  organisation: Organisation;
  agreement?: Agreement;
  form: Form;
  retired: ReadonlyArray<RetiredAnswer>;
}>;

export function organisationDirectory({
  transaction,
  organisations,
  agreements,
  forms,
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
    // Nothing for anyone but Admin, or for an ID that is none, or names nothing.
    async detail(actor: Actor | undefined, id: string): Promise<OrganisationDetail | undefined> {
      if (!holdsRole(actor, "admin") || !z.guid().safeParse(id).success) return undefined;
      return transaction.run(async (context) => {
        const organisation = await organisations.find(context, { kind: "admin" }, id);
        if (!organisation) return undefined;
        const form = currentForm("organisation_details");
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
