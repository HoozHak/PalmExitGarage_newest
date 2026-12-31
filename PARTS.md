# DH MotorWorks parts catalog

## At the counter

Open **Parts & Inventory**. Type a number from the box, a brand or a few words. Try **M1-110A**, **m1110a**, **NGK 5464**, **BKR5EIX11** or **cabin filter**. Confirm the brand, part number, unit and vehicle fit before ordering. Search results are not a fit guarantee.

Choose **Edit**, set **Customer price** in dollars before tax, then **Save part**. Leave **Our cost** blank until the supplier invoice is available. Enter **0.00** only for a part that actually cost nothing. Enter the count on the shelf under **On hand**. A part with zero stock can still be quoted or ordered. Order approval deducts available stock down to zero. The app does not place orders or track backorders.

The 43 starter entries cover oil, cabin and engine air filters, spark plugs, wipers and serpentine belts. The opening customer price for a new starter entry matches its O’Reilly public price reference per item. These are snapshots from published listings reviewed December 31, 2026. Actual local, promotional and commercial prices can differ. Follow the price link to verify before quoting. A vehicle in a source URL describes the listing context only.

## Schema

| Owner sees | PostgreSQL field | Meaning |
| --- | --- | --- |
| Part number | parts.part_number | Text printed on the box. Keep punctuation and leading zeros. |
| Brand | parts.brand | Manufacturer or product brand. Part numbers can repeat across brands. |
| Part name | parts.item | Short name, such as Spark plug. |
| Description | parts.description | Size, product line or distinguishing detail. |
| Other numbers | parts.aliases | Array of alternate numbers for the same item. Excludes unverified substitutes. |
| Category | parts.category | Group for filtering. |
| Sold by | parts.unit | Unit for prices and counts, such as each, pair or set. |
| On hand | parts.quantity_on_hand | Whole units physically in the shop. Defaults to zero. |
| Our cost | parts.cost_paid_cents | Nullable purchase cost per unit. Unknown costs prevent a misleading profit total. |
| O’Reilly | part_references.price_cents | Public reference matched on brand, part number and unit. |
| Customer price | parts.cost_charged_cents | Editable pretax price. The API mirrors this into cost_cents for existing quote and order screens. |
| Profit per unit | parts.profit_cents | Customer price less known cost, before overhead. |

The internal ID is parts.part_id. The part_key function removes punctuation and folds case for matching. Inventory, quotes and work orders rank exact part numbers first. The API serializes duplicate checks for numbered parts. Legacy duplicates are never merged automatically.

The reference table retains the O’Reilly line code, price in cents, review date and original source URL. The JSON source is [oreilly.json](server/catalog/oreilly.json). No automatic price synchronization runs. Changing a brand, number or unit may unlink its reference. Changing just the customer price keeps the comparison.

During first import, catalog_imports records oreilly-starter-v1 in the same transaction as the one-time reset of all parts to zero stock. Existing matching products retain their shop price and cost. Later startups skip the import, including for intentionally removed parts. New work_order_parts lines snapshot the actual sale price and the known unit cost. Old lines use the inventory cost available at migration because earlier versions did not capture purchase cost per order. Parts referenced by an order cannot be removed independently.
