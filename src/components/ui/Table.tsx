import React from "react";

export interface TableColumn {
  key: string;
  header: string;
  align?: "left" | "right";
}

export interface TableProps {
  caption: string;
  columns: TableColumn[];
  rows: Array<Record<string, React.ReactNode>>;
  className?: string;
}

export function Table({ caption, columns, rows, className = "" }: TableProps) {
  return (
    <div className={`overflow-x-auto rounded-card border border-rule bg-surface ${className}`}>
      <table className="w-full border-collapse text-left text-base">
        <caption className="border-b border-rule bg-ground px-4 py-2.5 text-left text-sm font-semibold text-ink">
          {caption}
        </caption>
        <thead>
          <tr className="border-b border-rule bg-ground/60">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`px-4 py-2.5 text-sm font-semibold text-ink ${
                  col.align === "right" ? "text-right" : "text-left"
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr
              key={idx}
              className="border-b border-rule last:border-b-0 odd:bg-surface even:bg-ground/30"
            >
              {columns.map((col, colIdx) => {
                const cell = row[col.key];
                if (colIdx === 0) {
                  return (
                    <th
                      key={col.key}
                      scope="row"
                      className={`px-4 py-2.5 font-medium text-ink ${
                        col.align === "right" ? "text-right" : "text-left"
                      }`}
                    >
                      {cell}
                    </th>
                  );
                }
                return (
                  <td
                    key={col.key}
                    className={`px-4 py-2.5 text-secondary ${
                      col.align === "right" ? "text-right" : "text-left"
                    }`}
                  >
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
