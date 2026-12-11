import { Button, Dialog, useToast } from "@/design-system";
import { useCase } from "@/entities/case/store";
import { useClearFlag, useFlagSupplier, useSuppliers } from "@/entities/supplier/api";
import type { SupplierRef } from "@/shared/types";

/** Undo flags the supplier again with the same evidence and restores the case. */
export function WithdrawFlagDialog({
  supplier,
  last,
  onClose,
}: {
  /** null: closed. */
  supplier: SupplierRef | null;
  last: boolean;
  onClose: () => void;
}) {
  const suppliers = useSuppliers();
  const clearFlag = useClearFlag();
  const flag = useFlagSupplier();
  const { state, restore, reload } = useCase();
  const toast = useToast();

  const withdraw = (s: SupplierRef) => {
    const reason = suppliers.data?.items.find((x) => x.supplier_id === s.supplier_id)?.flag?.reason;
    const before = state;
    // mutateAsync: mutate callbacks are skipped once this unmounts (the last flag).
    clearFlag.mutateAsync(s.supplier_id).then(
      () => {
        onClose();
        toast({
          text: `Flag on ${s.name} withdrawn`,
          onUndo: reason
            ? () => {
                void flag
                  .mutateAsync({ supplierId: s.supplier_id, reason })
                  .then(reload)
                  .then(
                    () => restore(before),
                    () => toast({ text: `Couldn't re-flag ${s.name}` }),
                  );
              }
            : undefined,
        });
      },
      () => {
        onClose();
        toast({ text: `Couldn't withdraw the flag on ${s.name}` });
      },
    );
  };

  return (
    <Dialog
      open={!!supplier}
      onClose={() => !clearFlag.isPending && onClose()}
      width="sm"
      title={`Withdraw the flag on ${supplier?.name ?? ""}?`}
      footer={
        <>
          <Button blocked={clearFlag.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" blocked={clearFlag.isPending} onClick={() => supplier && withdraw(supplier)}>
            {clearFlag.isPending ? "Withdrawing…" : "Withdraw flag"}
          </Button>
        </>
      }
    >
      <p className="m-0 text-foreground-secondary">
        {last
          ? "This is the last flag, so the case closes: the toys leave the queue and every step recorded for them, recalls and new sources included, is cleared."
          : `The toys only ${supplier?.name ?? "this supplier"} reaches leave the queue, and its order halt is dropped. Steps recorded for the other flags stay.`}
      </p>
    </Dialog>
  );
}
