import type { ReactNode } from "react";

import { cn } from "../lib/cn";
import { Panel } from "../primitives/Panel";

export type Column<Row> = {
  key: string;
  header: ReactNode;
  width: string;
  align?: "left" | "right";
  cell: (row: Row) => ReactNode;
};

export function DataTable<Row>({
  label,
  columns,
  rows,
  rowKey,
  minWidth = 760,
  empty,
  rowAlign = "center",
}: {
  label: string;
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  minWidth?: number;
  empty?: ReactNode;
  rowAlign?: "center" | "start";
}) {
  const template = { gridTemplateColumns: columns.map((c) => c.width).join(" ") };
  // display: grid can drop table semantics, so the roles are explicit.
  return (
    <Panel aria-label={label} className="overflow-x-auto shadow-none">
      <table role="table" className="block w-full border-collapse" style={{ minWidth }}>
        <thead role="rowgroup" className="block">
          <tr
            role="row"
            className="grid gap-4 border-b border-border bg-surface-sunken px-4 py-2.5 text-caption text-muted-foreground"
            style={template}
          >
            {columns.map((c) => (
              <th
                key={c.key}
                role="columnheader"
                scope="col"
                className={cn("p-0 font-semibold", c.align === "right" ? "text-right" : "text-left")}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              role="row"
              className={cn(
                "grid gap-4 border-b border-border-hairline px-4 py-3 last:border-b-0 hover:bg-surface-subtle",
                rowAlign === "center" ? "items-center" : "items-start",
              )}
              style={template}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  role="cell"
                  className={cn("min-w-0 p-0", c.align === "right" && "text-right tabular-nums")}
                >
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && empty && <div className="px-4 py-6 text-muted-foreground">{empty}</div>}
    </Panel>
  );
}
