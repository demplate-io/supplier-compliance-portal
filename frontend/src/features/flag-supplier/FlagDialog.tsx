import { useCallback, useId, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { Button, Choice, Dialog, IdText, Input, Label, Select, SkeletonRows, cn, useToast } from "@/design-system";
import { haltOrders } from "@/entities/case/actions";
import { useCase } from "@/entities/case/store";
import { useClearFlag, useFlagSupplier, useSuppliers } from "@/entities/supplier/api";
import { FlagDialogContext } from "@/entities/supplier/flag-dialog";
import { money } from "@/shared/format";
import { paths } from "@/shared/routes";

import { flagBlockedReason, flagReason } from "./rules";

const EVIDENCE = ["Audit finding", "Inspection", "Media report", "Other"];

export function FlagDialogProvider({ children }: { children: ReactNode }) {
  // null: closed. Otherwise the supplier to start with, if any.
  const [open, setOpen] = useState<{ supplierId?: string } | null>(null);
  // Here, not in the form: it can't close while saving, so the halt and toast aren't lost.
  const flag = useFlagSupplier();
  const close = () => !flag.isPending && setOpen(null);
  const { reset } = flag;
  const openDialog = useCallback(
    (supplierId?: string) => {
      reset();
      setOpen({ supplierId });
    },
    [reset],
  );
  return (
    <FlagDialogContext.Provider value={openDialog}>
      {children}
      <Dialog open={!!open} onClose={close} title="Flag a supplier for child labor">
        {open && <FlagForm flag={flag} initial={open.supplierId} onDone={() => setOpen(null)} />}
      </Dialog>
    </FlagDialogContext.Provider>
  );
}

function FlagForm({
  flag,
  initial,
  onDone,
}: {
  flag: ReturnType<typeof useFlagSupplier>;
  initial?: string;
  onDone: () => void;
}) {
  const ids = { q: useId(), ev: useId(), why: useId() };
  const suppliers = useSuppliers();
  const clear = useClearFlag();
  const { state, update, restore, reload, stamp } = useCase();
  const toast = useToast();
  const navigate = useNavigate();
  const [query, setQuery] = useState(initial ?? "");
  const [picked, setPicked] = useState<string | null>(initial ?? null);
  const [evidence, setEvidence] = useState(EVIDENCE[0]);
  const [reference, setReference] = useState("");
  const [haltNow, setHaltNow] = useState(true);

  if (suppliers.isPending) return <SkeletonRows rows={5} />;
  const items = suppliers.data?.items ?? [];
  const q = query.trim().toLowerCase();
  const matches = (q ? items.filter((s) => `${s.name} ${s.supplier_id}`.toLowerCase().includes(q)) : items).slice(0, 6);
  const sel = items.find((s) => s.supplier_id === picked);
  const reason = flagReason(evidence, reference);
  const blockedReason = flagBlockedReason({ supplier: sel, reference, reason, pending: flag.isPending });

  const submit = () => {
    if (!sel || blockedReason) return;
    // mutateAsync: mutate callbacks are skipped once the form is gone.
    void flag.mutateAsync({ supplierId: sel.supplier_id, reason }).then(
      () => {
        const before = haltNow ? update((s) => haltOrders(s, [sel.supplier_id], (id) => stamp([id]))) : state;
        toast({
          text: `${sel.name} flagged${haltNow ? " · orders halted" : ""}`,
          onUndo: () => {
            void clear
              .mutateAsync(sel.supplier_id)
              .then(reload)
              .then(
                () => restore(before),
                () => toast({ text: `Couldn't withdraw the flag on ${sel.name}` }),
              );
          },
        });
        onDone();
        void navigate(paths.open);
      },
      () => {}, // shown in the form (flag.isError)
    );
  };

  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.q}>1 · Supplier</Label>
        <Input
          id={ids.q}
          placeholder="Search by name or ID, e.g. Zenith"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // The dialog's first field: <dialog> moves focus here when it opens.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
        />
        <div role="radiogroup" aria-label="Matching suppliers" className="flex flex-col gap-1.5">
          {matches.map((s) => (
            <label
              key={s.supplier_id}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2",
                picked === s.supplier_id ? "border-primary bg-selected" : "border-border bg-card",
              )}
            >
              <input
                type="radio"
                name="flag-supplier"
                checked={picked === s.supplier_id}
                onChange={() => setPicked(s.supplier_id)}
                className="m-0 size-4 accent-primary"
              />
              <span className="font-semibold">{s.name}</span>
              <IdText>{s.supplier_id}</IdText>
              <span className="text-muted-foreground">{s.hq_country}</span>
              {s.flag && (
                <span className="ml-auto text-caption text-destructive-subtle-foreground">already flagged</span>
              )}
            </label>
          ))}
          {matches.length === 0 && (
            <div className="text-small text-muted-foreground">No supplier in your supply chain matches.</div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.ev}>2 · Evidence</Label>
        <div className="flex flex-wrap gap-2">
          <Select id={ids.ev} value={evidence} onChange={(e) => setEvidence(e.target.value)}>
            {EVIDENCE.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </Select>
          <Input
            aria-label="Reference"
            placeholder="Reference, e.g. Audit report Nov 2026"
            className="flex-[1_1_220px]"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="font-semibold">3 · What happens next</div>
        <div className="flex flex-col gap-1 rounded-md bg-muted px-3.5 py-3">
          {sel ? (
            <>
              <div>
                Affects <b>{sel.toy_count} of your toys</b> · {sel.part_count} parts
              </div>
              <div className="text-muted-foreground">{money(sel.exposure_usd)} / year of revenue is exposed</div>
            </>
          ) : (
            <div className="text-muted-foreground">Pick a supplier to see which toys it reaches.</div>
          )}
        </div>
        <Choice
          type="checkbox"
          checked={haltNow}
          onChange={() => setHaltNow((v) => !v)}
          label={`Halt all open orders with ${sel?.name ?? "this supplier"} now`}
        />
      </div>

      {flag.isError && (
        <div role="alert" className="text-small text-destructive-subtle-foreground">
          Couldn't flag the supplier: {flag.error.message}
        </div>
      )}
      {blockedReason && (
        <div id={ids.why} className="text-caption text-muted-foreground">
          {blockedReason}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button blocked={flag.isPending} onClick={onDone}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          blocked={!!blockedReason}
          blockedReasonId={blockedReason ? ids.why : undefined}
          onClick={submit}
        >
          Flag supplier
        </Button>
      </div>
    </>
  );
}
