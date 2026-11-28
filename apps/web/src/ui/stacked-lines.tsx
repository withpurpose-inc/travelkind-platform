import { Fragment } from "react";

// A heading whose line breaks are part of the wording.
export function StackedLines({ lines }: Readonly<{ lines: ReadonlyArray<string> }>) {
  return lines.map((line, index) => (
    <Fragment key={line}>
      {index > 0 && <br />}
      {line}
    </Fragment>
  ));
}
