import { Panel } from "@/design-system";
import type { ToyCase } from "@/entities/case/model";
import { timeline } from "@/entities/case/rules";
import { date } from "@/shared/format";

/** Every recorded step of one toy, newest first. */
export function ActivityPanel({ toyName, toyCase }: { toyName: string; toyCase?: ToyCase }) {
  const steps = timeline(toyCase).toReversed();
  return (
    <Panel
      aria-label="Activity"
      className="flex min-w-0 flex-[1_1_280px] flex-col gap-3 self-start px-4 py-4 xl:max-w-[340px]"
    >
      <h2 className="m-0 text-eyebrow text-muted-foreground uppercase">Activity · {steps.length}</h2>
      {steps.length === 0 ? (
        <p className="m-0 text-small text-muted-foreground">Nothing recorded yet.</p>
      ) : (
        <ol aria-label={`Timeline of ${toyName}`} className="m-0 flex list-none flex-col gap-2 p-0">
          {steps.map((s, i) => (
            // Two parts can share a label and a time; the list never reorders.
            // oxlint-disable-next-line react/no-array-index-key
            <li key={i} className="rounded-md border border-border-hairline bg-surface-subtle px-3 py-2">
              <div className="text-caption font-semibold text-primary-subtle-foreground tabular-nums">
                {s.by} · {date(s.at)}
              </div>
              <div className="mt-0.5 text-small">{s.text}</div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
