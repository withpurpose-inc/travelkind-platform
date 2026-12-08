// The wording of a form, section by section, each piece to change on its own.
import type { EditableSection } from "@travelkind/core";
import { Disclosure } from "@/ui/disclosure";
import { wordingCopy } from "./copy";
import type { WordingAction } from "./states";
import { WordingForm } from "./wording-form";

type Props = Readonly<{
  sections: ReadonlyArray<EditableSection>;
  action: WordingAction;
}>;

export function WordingSections({ sections, action }: Props) {
  return sections.map(({ section, fields }, at) => (
    <Disclosure
      key={section.target.targetKey}
      summary={wordingCopy.section(at + 1, section.defaults.label)}
    >
      {[section, ...fields].map((item) => (
        <WordingForm
          // A section and a field may be named alike.
          key={`${item.target.target}:${item.target.targetKey}`}
          item={item}
          title={item.defaults.label}
          action={action}
        />
      ))}
    </Disclosure>
  ));
}
