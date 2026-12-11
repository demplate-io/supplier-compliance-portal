import { Button, StageTrack } from "@/design-system";
import { Phase, TrackKind } from "@/entities/case/model";
import type { ToyPlan } from "@/entities/case/rules";

import { by } from "./text";
import type { ToyActions } from "./useToyActions";

export function ProgressTracks({ plan, actions }: { plan: ToyPlan; actions: ToyActions }) {
  const firstOpen = plan.tracks.findIndex((x) => !x.closed);
  return (
    <div className="flex flex-col gap-2.5">
      <h2 className="m-0 text-body font-semibold">Progress</h2>
      <p className="m-0 text-small text-muted-foreground">
        {plan.phase === Phase.Open
          ? "Already started. Record each stage when it happens."
          : "Every decision is made. Record each stage when it happens; the toy is resolved when all are closed."}
      </p>
      {plan.tracks.map((t, i) => (
        <StageTrack
          key={t.id}
          title={t.title}
          sub={t.sub}
          done={t.done}
          stages={t.stages.map((s) => ({ label: s.label, meta: s.done ? by(s.done) : undefined }))}
          actions={
            <>
              <Button
                variant={plan.phase === Phase.Progress && firstOpen === i ? "primary" : "secondary"}
                size="sm"
                onClick={() => actions.advance(t)}
              >
                {t.next}
              </Button>
              {t.kind === TrackKind.Source && t.done === 0 && (
                <Button variant="link" onClick={() => actions.specFailed(t)}>
                  Spec failed: choose another source
                </Button>
              )}
            </>
          }
        />
      ))}
    </div>
  );
}
