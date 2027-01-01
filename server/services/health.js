const fs = require('node:fs');
const path = require('node:path');
const db = require('../config/database');

const template = fs.readFileSync(path.join(__dirname, 'health.html'), 'utf8');
const pacific = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric',
  hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short'
});
const checks = [];
let pending;

async function probe() {
  const start = performance.now();
  let ok = true;
  try {
    await db.pool.query('SELECT 1 FROM customers LIMIT 1');
  } catch {
    ok = false;
  }
  const sample = {ok, ms: Math.max(1, Math.round(performance.now()-start)), at: pacific.format(new Date())};
  checks.push(sample);
  if (checks.length > 36) checks.shift();
  return sample;
}

async function health(req, res) {
  // Share simultaneous probes. Keep the original JSON contract for Render.
  pending ??= probe().finally(() => { pending = null; });
  const check = await pending;
  res.status(check.ok ? 200 : 503).set('Cache-Control','no-store');
  if (req.path.startsWith('/api/')) {
    return res.json(check.ok ? {status:'ok',database:'postgresql'} : {status:'unavailable'});
  }
  res.set({
    'X-Robots-Tag':'noindex, nofollow',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
  });
  const bars = checks.map(c => '<span class="'+(c.ok?'pass':'fail')+'" title="'+c.at+' · '+
    (c.ok?c.ms+' ms':'Failed')+'"></span>').join('');
  const fields = {
    state:check.ok?'online':'issue',
    title:check.ok?'All systems operational':'Database unavailable',
    message:check.ok?'The shop website and database are responding.':'The website is responding, but shop records may be unavailable.',
    symbol:check.ok?'✓':'!',
    database:check.ok?'Connected':'Unavailable',
    time:check.at,
    latency:check.ok?check.ms+' ms':'No response',
    bars:'<span></span>'.repeat(36-checks.length)+bars,
    summary:checks.filter(c=>c.ok).length+' of '+checks.length+' passed'
  };
  res.type('html').send(template.replace(/{{(\w+)}}/g, (_,key)=>fields[key]));
}
module.exports = health;
