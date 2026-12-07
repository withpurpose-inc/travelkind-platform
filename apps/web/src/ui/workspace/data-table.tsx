// Records in rows, in a panel. On a narrow screen the table keeps each short value
// on its line and scrolls sideways, in a region the keyboard can reach and scroll,
// with a shadow at the side that has more.
import type { ReactNode } from "react";
import { PANEL } from "../surface";

export type Column<Row> = Readonly<{
  heading: string;
  // Its heading is read out but not seen: a column of buttons.
  unseen?: boolean;
  cell: (row: Row) => ReactNode;
  // Long words of a person's or a machine's own, which take several lines.
  long?: boolean;
}>;

type Props<Row> = Readonly<{
  label: string;
  // The first names the row.
  columns: ReadonlyArray<Column<Row>>;
  rows: ReadonlyArray<Row>;
}>;

const CELL = "px-5 py-3.5 text-left align-middle whitespace-nowrap";
// Wide enough to be read, whatever the other columns ask for.
const LONG = "block min-w-48 whitespace-normal wrap-anywhere";

export function DataTable<Row extends Readonly<{ id: string }>>({
  label,
  columns,
  rows,
}: Props<Row>) {
  const [first, ...rest] = columns;
  const held = ({ cell, long }: Column<Row>, row: Row) =>
    long ? <span className={LONG}>{cell(row)}</span> : cell(row);
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={`scroll-hint relative overflow-x-auto ${PANEL}`}
    >
      <table className="w-full wrap-normal text-small">
        <thead className="border-b border-line bg-sunken">
          <tr>
            {columns.map(({ heading, unseen }) => (
              <th key={heading} scope="col" className={`${CELL} text-caption font-semibold`}>
                <span className={unseen ? "sr-only" : undefined}>{heading}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-sunken">
              <th scope="row" className={`${CELL} font-semibold`}>
                {held(first, row)}
              </th>
              {rest.map((column) => (
                <td key={column.heading} className={CELL}>
                  {held(column, row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
