import type { ReactNode } from "react";

import { Callout } from "@/design-system";
import { ReasonKind } from "@/entities/case/model";

const look = {
  [ReasonKind.Sole]: { tone: "destructive", icon: "recall" },
  [ReasonKind.TwoSources]: { tone: "warning", icon: "check" },
  [ReasonKind.Clean]: { tone: "neutral", icon: "clean" },
} as const;

export function ReasonCallout({ kind, title, children }: { kind: ReasonKind; title: ReactNode; children?: ReactNode }) {
  return (
    <Callout {...look[kind]} title={title}>
      {children}
    </Callout>
  );
}
