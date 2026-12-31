const catalog = require('./oreilly.json');

// Called inside the existing locked schema transaction. This marker is committed
// together with the import, so restarts never reset counts or restore deleted rows.
async function importCatalog(client) {
  const first = await client.query(
    'INSERT INTO catalog_imports(name) VALUES ($1) ON CONFLICT DO NOTHING RETURNING name',
    ['oreilly-starter-v1']
  );
  if (!first.rowCount) return;
  await client.query('UPDATE parts SET quantity_on_hand=0 WHERE quantity_on_hand<>0');
  const input = [JSON.stringify(catalog.parts), catalog.unit, catalog.reviewed];
  const rows = `jsonb_to_recordset($1::jsonb) AS src(
    brand text, number text, name text, category text, description text, aliases text[],
    line text, cents integer, url text)`;
  await client.query(`INSERT INTO part_references
    (brand,part_number,line_code,unit,price_cents,source_url,reviewed_on)
    SELECT brand,number,line,$2,cents,url,$3 FROM ${rows}`, input);
  await client.query(`INSERT INTO parts
    (brand,part_number,item,category,description,aliases,unit,cost_cents,cost_charged_cents,quantity_on_hand)
    SELECT brand,number,name,category,description,aliases,$2,cents,cents,0 FROM ${rows}
    WHERE NOT EXISTS (SELECT FROM parts p WHERE part_key(p.brand)=part_key(src.brand)
      AND part_key(p.part_number)=part_key(src.number))`, input.slice(0,2));
  const {rows:[audit]} = await client.query(`SELECT count(*) AS total,
    count(*) FILTER (WHERE quantity_on_hand<>0) AS stocked FROM parts`);
  console.log('Parts catalog initialized:', catalog.parts.length, 'references,', audit.total, 'parts,', audit.stocked, 'with stock');
}
module.exports = { importCatalog };
