import { Button, EmptyState } from "@/design-system";

export function NothingFlagged({ onFlag }: { onFlag: () => void }) {
  return (
    <EmptyState
      label="Nothing open"
      title="Nothing needs your attention"
      body="When you learn that a supplier uses child labor, flag it. FairToy finds every toy it reaches and walks you through the recall and the new sources, one toy at a time."
      action={
        <Button variant="primary" onClick={onFlag}>
          Flag a supplier
        </Button>
      }
    />
  );
}
