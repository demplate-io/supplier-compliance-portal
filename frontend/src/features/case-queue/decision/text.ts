import type { Stamp } from "@/entities/case/model";
import type { PartCheck } from "@/entities/case/rules";
import { date } from "@/shared/format";

export const by = (s: Stamp) => `${date(s.at)} · ${s.by}`;
export const secondSource = (c: PartCheck) => c.clean?.supplier ?? "the second source";
