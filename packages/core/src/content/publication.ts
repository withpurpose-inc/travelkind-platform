// Whether a version of a form may be published (docs/03 §4). Answers saved
// against earlier versions must still mean what they did.
import { fieldsOf, type Form } from "./form";

export type Publication =
  | Readonly<{ outcome: "publish" }>
  // It is published already, as it is.
  | Readonly<{ outcome: "published" }>
  | Readonly<{ outcome: "refused"; reasons: ReadonlyArray<string> }>;

// The same form, however its names are ordered: the database keeps its own order.
const canonical = (form: Form) =>
  JSON.stringify(form, (_, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([one], [two]) => (one < two ? -1 : 1)))
      : value,
  );

// The keys that name a form's parts, each kind apart.
const KINDS = {
  section: (form: Form) => form.sections.map(({ key }) => key),
  field: (form: Form) => fieldsOf(form).map(({ key }) => key),
};

// A key an earlier version used and the latest no longer does is retired.
function returned(form: Form, published: ReadonlyArray<Form>, latest: Form) {
  return Object.entries(KINDS).flatMap(([kind, keysOf]) => {
    const used = new Set(published.flatMap(keysOf));
    const kept = new Set(keysOf(latest));
    return keysOf(form)
      .filter((key) => used.has(key) && !kept.has(key))
      .map((key) => `the ${kind} ${key} was retired and can't come back: use a new key`);
  });
}

function retyped(form: Form, published: ReadonlyArray<Form>) {
  const earlier = published.flatMap(fieldsOf);
  return fieldsOf(form)
    .filter(({ key, type }) => earlier.some((one) => one.key === key && one.type !== type))
    .map(({ key }) => `the field ${key} has changed its type: use a new key`);
}

// An answer saved as a choice is shown by that choice's words, so none is
// dropped from a field: it is marked retired instead.
function dropped(form: Form, published: ReadonlyArray<Form>) {
  const earlier = published.flatMap(fieldsOf);
  return fieldsOf(form).flatMap(({ key, options }) => {
    const kept = new Set(options?.map((choice) => choice.key));
    const had = earlier.filter((one) => one.key === key).flatMap((one) => one.options ?? []);
    return [...new Set(had.map((choice) => choice.key))]
      .filter((choice) => !kept.has(choice))
      .map(
        (choice) => `the field ${key} has dropped the choice ${choice}: mark it retired instead`,
      );
  });
}

export function publicationOf(form: Form, published: ReadonlyArray<Form>): Publication {
  const refused = (...reasons: string[]): Publication => ({
    outcome: "refused",
    reasons: reasons.map((reason) => `${form.key} version ${form.version}: ${reason}`),
  });
  const same = published.find(({ version }) => version === form.version);
  // An earlier build, run again after a rollback, finds its own version here.
  if (same) {
    return canonical(same) === canonical(form)
      ? { outcome: "published" }
      : refused("published already with other content: raise the version");
  }
  const [latest] = [...published].sort((one, two) => two.version - one.version);
  if (!latest) return { outcome: "publish" };
  if (form.version < latest.version) {
    return refused(`older than version ${latest.version}, which is published: raise the version`);
  }
  const reasons = [
    ...returned(form, published, latest),
    ...retyped(form, published),
    ...dropped(form, published),
  ];
  return reasons.length > 0 ? refused(...reasons) : { outcome: "publish" };
}
