// Names for the generated API types (./api.d.ts, `npm run gen:api`). Never edit that file.
import type { components } from "./api";

type Schemas = components["schemas"];

export type SupplierRef = Schemas["SupplierRef"];
export type FactoryRef = Schemas["FactoryRef"];
export type TraceStep = Schemas["TraceStep"];
export type ToySummary = Schemas["ToySummary"];

export type MeResponse = Schemas["MeResponse"];

export type BomSource = Schemas["BomSource"];
export type BomLine = Schemas["BomLine"];
export type ToyDetail = Schemas["ToyDetail"];

export type SupplierSummary = Schemas["SupplierSummary"];
export type ImpactToy = Schemas["ImpactToy"];
