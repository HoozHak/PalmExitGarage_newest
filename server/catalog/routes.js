const db = require('../config/database');

const list = `SELECT p.*, p.quantity_on_hand > 0 AS in_stock,
  r.price_cents AS reference_cents, r.line_code,
  split_part(r.source_url,'/v/',1) AS source_url,
  to_char(r.reviewed_on,'YYYY-MM-DD') AS reviewed_on
  FROM parts p LEFT JOIN part_references r
    ON part_key(r.brand)=part_key(p.brand) AND part_key(r.part_number)=part_key(p.part_number)
    AND lower(r.unit)=lower(p.unit)
  ORDER BY p.category,p.item,p.brand,p.part_number`;

const clean = value => typeof value === 'string' ? value.trim() : '';
const amount = value => Number.isInteger(value) && value >= 0 && value <= 2147483647;
async function save(req,res) {
  const data=req.body;
  const id=req.params.id || null;
  const brand=clean(data.brand), item=clean(data.item), number=clean(data.part_number);
  const unit=clean(data.unit) || 'each';
  const price=data.cost_charged_cents ?? data.cost_cents;
  const cost=data.cost_paid_cents ?? null;
  const qty=data.quantity_on_hand ?? 0;
  const aliases=Array.isArray(data.aliases) ? [...new Set(data.aliases.map(clean).filter(Boolean))] : [];
  if (!brand || !item || !/[a-z0-9]/i.test(brand) || (number && !/[a-z0-9]/i.test(number)) ||
      brand.length>100 || item.length>255 || number.length>100 || unit.length>30 ||
      clean(data.category).length>100 || aliases.length>30 || aliases.some(a=>a.length>100) ||
      !amount(price) || (cost!==null && !amount(cost)) || !amount(qty)) {
    return res.status(400).json({error:'Check the brand, part name, prices and whole number on hand.'});
  }
  try {
    const result=await db.transaction(async client=>{
      // Serialize the duplicate check without forcing legacy duplicates to merge.
      await client.query('SELECT pg_advisory_xact_lock(731805)');
      if(number) {
        const duplicate=await client.query(`SELECT part_id FROM parts WHERE part_key(brand)=part_key($1)
          AND part_key(part_number)=part_key($2) AND part_id IS DISTINCT FROM $3::integer LIMIT 1`,[brand,number,id]);
        if(duplicate.rowCount) return {status:409,error:'That brand and part number already exist. Search for the part and edit it instead.'};
      }
      const fields=[brand,item,number||null,cost,price,cost===null?null:price-cost,clean(data.category),
        clean(data.description),qty,aliases,unit];
      if(!id) {
        const added=await client.query(`INSERT INTO parts(brand,item,part_number,cost_paid_cents,
          cost_charged_cents,cost_cents,profit_cents,category,description,quantity_on_hand,aliases,unit)
          VALUES($1,$2,$3,$4,$5,$5,$6,$7,$8,$9,$10,$11) RETURNING part_id`,fields);
        return added.rows[0];
      }
      const updated=await client.query(`UPDATE parts SET brand=$1,item=$2,part_number=$3,cost_paid_cents=$4,
        cost_charged_cents=$5,cost_cents=$5,profit_cents=$6,category=$7,description=$8,
        quantity_on_hand=$9,aliases=$10,unit=$11 WHERE part_id=$12 AND
        ($13::timestamptz IS NULL OR date_trunc('milliseconds',updated_at)=$13)
        RETURNING part_id`,[...fields,id,data.updated_at || null]);
      return updated.rows[0] || {status:409,error:'This part changed. Reload the inventory before editing again.'};
    });
    res.status(result.status || 200).json(result);
  } catch {
    res.status(500).json({error:'Could not save this part.'});
  }
}

module.exports = function registerParts(app) {
  app.get('/api/parts',async (req,res)=>{
    try { res.json((await db.pool.query(list)).rows); }
    catch { res.status(500).json({error:'Could not load inventory.'}); }
  });
  app.post('/api/parts',save);
  app.put('/api/parts/:id',save);
  app.delete('/api/parts/:id',async(req,res)=>{
    try {
      const result=await db.pool.query('DELETE FROM parts WHERE part_id=$1',[req.params.id]);
      if(!result.rowCount) return res.status(404).json({error:'Part not found.'});
      res.json({message:'Part deleted.'});
    } catch(error) {
      if(['23503','23001'].includes(error.code)) return res.status(409).json({error:'This part is on a work order. Set stock to zero to keep its history.'});
      res.status(500).json({error:'Could not remove this part.'});
    }
  });
};
