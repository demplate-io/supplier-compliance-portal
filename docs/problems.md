# Problems we solve

A toy brand ("finisher") learns that a supplier may use child labor.
It has to act fast and can't see its own supply chain.

## 1. Which toys are hit?
- A toy has 20–50 parts. Each part comes from one or two suppliers.
- FairToy traces every toy to its parts, suppliers and factories.
- Flag a supplier: every toy that uses it shows up in seconds.

## 2. Is the toy really hit?
- Some parts have two sources. We don't know which one was used.
- **Affected:** a part has no clean source. Recall.
- **At risk:** a part has a clean second source. Check which one made the stock.

## 3. What first?
- Most suppliers reach most toys. A plain list doesn't help.
- Toys are ranked by revenue / year (price × units).
- The biggest exposure is at the top.

## 4. What do we do with each toy?
- One case, a few steps: halt orders, recall, replace the source or discontinue.
- Alternatives come from clean suppliers, cheapest first.
- Each supplier's halt lifts once its toys are done.

## 5. Keep each brand's data private
- Brands share suppliers, never flags, prices or decisions.
- One brand can't see or change another's data.
