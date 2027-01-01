const router = require('express').Router();
const db = require('../config/database');

const monthPattern = /^(?:19|20|21)\d{2}-(?:0[1-9]|1[0-2])$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const stale = 'This entry changed or was removed. Close the form and refresh the schedule.';
const fields = `a.id, to_char(a.day,'YYYY-MM-DD') AS day,
  to_char(a.start_time,'HH24:MI') AS start, to_char(a.end_time,'HH24:MI') AS finish,
  a.title,a.notes,a.customer_id,a.blocked,a.revision`;

function failure(res,error) {
  if (error.code==='23503') return res.status(409).json({error:'Choose a customer who is still on file.'});
  res.status(500).json({error:'Could not update the schedule. Refresh before trying again.'});
}

router.get('/', async (req,res)=>{
  const {month} = req.query;
  if (typeof month!=='string' || !monthPattern.test(month)) return res.status(400).json({error:'Invalid month.'});
  try {
    const {rows}=await db.pool.query(`SELECT ${fields}, c.first_name || ' ' || c.last_name AS customer, c.phone
      FROM appointments a LEFT JOIN customers c USING(customer_id)
      WHERE day >= $1::date AND day < $1::date + interval '1 month'
      ORDER BY day,start_time NULLS FIRST,id`,[month+'-01']);
    res.set('Cache-Control','private, no-store').json(rows);
  } catch { res.status(500).json({error:'Could not read the schedule.'}); }
});

async function save(req,res) {
  const {id}=req.params;
  const {day,start,finish,blocked,title,notes='',customer_id=null,revision,overlaps=[]}=req.body || {};
  if (typeof day!=='string' || !monthPattern.test(day.slice(0,7)) || !/^\d{4}-\d\d-\d\d$/.test(day) ||
      !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0,10)!==day ||
      typeof title!=='string' || !title.trim() || title.length>160 || typeof notes!=='string' || notes.length>2000 ||
      typeof blocked!=='boolean' || (customer_id!==null && !Number.isSafeInteger(customer_id)) ||
      (id && !Number.isInteger(revision))) return res.status(400).json({error:'Check the title, date and appointment details.'});
  if (!(start===null && finish===null) && !(typeof start==='string' && typeof finish==='string' &&
      timePattern.test(start) && timePattern.test(finish) && start<finish))
    return res.status(400).json({error:'End time must be later on the same day.'});
  try {
    const result=await db.transaction(async client=>{
      // Serialize checks for the destination day so simultaneous bookings see one another.
      await client.query("SELECT pg_advisory_xact_lock(4194, $1::date - date '2000-01-01')",[day]);
      const {rows}=await client.query(`SELECT id,revision,title FROM appointments
        WHERE day=$1 AND id IS DISTINCT FROM $2::bigint AND
        (start_time IS NULL OR $3::time IS NULL OR (start_time<$4::time AND end_time>$3::time))
        ORDER BY id`,[day,id,start,finish]);
      const keys=rows.map(row=>row.id+'-'+row.revision);
      if (rows.length && JSON.stringify(keys)!==JSON.stringify(overlaps)) {
        return {error:'Overlaps with '+rows.map(r=>r.title).join(', ')+'. Save anyway?',overlaps:keys};
      }
      const values=[day,start,finish,title.trim(),notes.trim(),blocked,blocked?null:customer_id];
      const saved=id ? await client.query(`UPDATE appointments SET day=$1,start_time=$2,end_time=$3,title=$4,
        notes=$5,blocked=$6,customer_id=$7,revision=revision+1 WHERE id=$8 AND revision=$9 RETURNING id,revision`,
        [...values,id,revision]) : await client.query(`INSERT INTO appointments(day,start_time,end_time,title,notes,blocked,customer_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id,revision`,values);
      return saved.rows[0] || {error:stale};
    });
    res.status(result.error?409:200).json(result);
  } catch(error) { failure(res,error); }
}

router.post('/', save);
router.put('/:id([0-9]+)', save);
router.delete('/:id([0-9]+)', async(req,res)=>{
  if (!Number.isInteger(req.body?.revision)) return res.status(400).json({error:stale});
  try {
    const result=await db.pool.query('DELETE FROM appointments WHERE id=$1 AND revision=$2',[req.params.id,req.body.revision]);
    if (!result.rowCount) return res.status(409).json({error:stale});
    res.json({removed:true});
  } catch(error) { failure(res,error); }
});
module.exports=router;
