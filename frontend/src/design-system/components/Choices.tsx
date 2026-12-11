import type { ReactNode } from "react";

import { IdText } from "../primitives/Text";

export function AnswerOption({
  title,
  consequence,
  onClick,
}: {
  title: string;
  consequence: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-w-[230px] rounded-md border border-border-strong bg-card px-3.5 py-2.5 text-left text-foreground hover:bg-surface-sunken"
    >
      <span className="block font-semibold">{title}</span>
      <span className="text-caption text-muted-foreground">{consequence}</span>
    </button>
  );
}

export type PickerOption = { key: string; text: string };

export function SourcePicker({
  name,
  legend,
  partId,
  options,
  value,
  onChange,
  failed,
}: {
  name: string;
  legend: string;
  partId: string;
  options: PickerOption[];
  value: string | undefined;
  onChange: (key: string) => void;
  /** Struck out, not offered again. */
  failed?: PickerOption[];
}) {
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 rounded-md border border-border px-3.5 pt-2 pb-3">
      <legend className="px-1 text-small font-semibold">
        {legend} · <IdText className="font-normal">{partId}</IdText>
      </legend>
      {options.map((o) => (
        <label key={o.key} className="flex cursor-pointer items-center gap-2">
          <input
            type="radio"
            name={name}
            checked={value === o.key}
            onChange={() => onChange(o.key)}
            className="m-0 size-4 flex-none accent-primary"
          />
          <span>{o.text}</span>
        </label>
      ))}
      {failed?.map((o) => (
        <div key={o.key} className="flex items-center gap-2 pl-6 text-muted-foreground">
          <s>{o.text}</s>
          <span className="text-caption">· spec check failed</span>
        </div>
      ))}
    </fieldset>
  );
}

export function QuestionDraft({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-dashed border-input px-3.5 py-3">
      <div className="text-small font-semibold">{title}</div>
      <div className="rounded-sm bg-muted px-2.5 py-2 text-small text-foreground-secondary">{text}</div>
      {action}
    </div>
  );
}
