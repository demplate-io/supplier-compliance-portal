# The data

Six CSVs in `data/`: finishers, suppliers, factories, parts, toys, bill of materials.

## Quirks
- **Two sources:** 22 parts appear twice, each with another supplier, factory and cost. Stored as `parts` + `part_sources`.
- **Shared toy ids:** 5 toys belong to two finishers, with different price and volume. Toys and BOMs are keyed by (finisher, toy).
- **Missing addresses:** 6 factories have no address or city. Shown as unknown.
- **Duplicate factory names:** always show the factory id.
- **Empty supplier:** SUP-038 has no factories or parts. Not imported.
- **Idle factories:** 46 make no parts. Not imported.
- **Wide reach:** every finisher uses 49 of 50 suppliers.

## Shape
- 8 finishers, 50 suppliers, 186 factories in use, 400 parts, 300 toys.
- 18–50 parts per toy. 11,238 supply paths.

## Reference numbers (used in tests)

| Finisher | Flagged | Affected | At risk | Toys |
|---|---|---|---|---|
| FIN-001 | SUP-014 | 22 | 2 | 36 |
| FIN-004 | SUP-046 | 8 | 0 | 42 |
| FIN-004 | SUP-008 + SUP-014 | 39 | 0 | 42 |
| FIN-002 | SUP-023 | 11 | 0 | 40 |

## Demo case
- `--demo` flags three suppliers for `fin-001`: Zenith Industrial, Everstar Fabrication, Primero Components.
- 26 of 36 toys hit: 24 affected, 2 at risk.
- Orders with all three are halted. Echo Camp is resolved; Juniper Camp and Nimbus Rover are in progress; Willow Pony's recall has started. 23 toys are open.
