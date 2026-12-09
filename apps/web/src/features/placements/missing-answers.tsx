// The answers a placement still needs before it can be sent, each a way to its
// place in the editor.
import type { Finding, Form } from "@travelkind/core";
import { sectionAnchor } from "@/features/forms/section-anchor";
import { placementEditAt } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";
import { placementsCopy } from "./copy";

type Props = Readonly<{
  form: Form;
  findings: ReadonlyArray<Finding>;
  placementId: string;
}>;

export function MissingAnswers({ form, findings, placementId }: Props) {
  if (findings.length === 0) return null;
  const missing = findings.flatMap(({ key }) => {
    const section = form.sections.find(({ fields }) => fields.some((field) => field.key === key));
    const field = section?.fields.find((each) => each.key === key);
    return section && field ? [{ key, section, field }] : [];
  });
  return (
    <div role="note" className="mb-8 rounded-panel border border-line-danger bg-raised p-5">
      <h2 className="mb-3 text-small font-semibold text-danger">
        {placementsCopy.preview.missing}
      </h2>
      <ul className="grid list-disc gap-1 pl-5 text-note">
        {missing.map(({ key, section, field }) => (
          <li key={key}>
            <PageLink
              href={`${placementEditAt(placementId)}#${sectionAnchor(section.key)}`}
              className="text-link underline"
            >
              {field.wording.label}
            </PageLink>{" "}
            <span className="text-caption">
              {placementsCopy.preview.missingIn} {section.wording.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
