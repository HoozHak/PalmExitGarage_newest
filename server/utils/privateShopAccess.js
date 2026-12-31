const crypto = require('node:crypto');

function privateShopAccess(req, res, next) {
  const username = process.env.SHOP_USERNAME;
  const password = process.env.SHOP_PASSWORD;
  if (!username || !password) {
    if (process.env.NODE_ENV === 'production') return res.status(503).send('Shop access is not configured');
    return next();
  }
  const expected = Buffer.from('Basic ' + Buffer.from(username + ':' + password).toString('base64'));
  const actual = Buffer.from(req.headers.authorization || '');
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    res.set('WWW-Authenticate', 'Basic realm="D.H. Motorworks", charset="UTF-8"');
    return res.status(401).send('Shop login required');
  }
  res.set('Cache-Control', 'no-store');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    if (req.get('Sec-Fetch-Site') === 'cross-site' || (req.get('Origin') && req.get('Origin') !== (process.env.PUBLIC_URL || req.protocol + '://' + req.get('host')))) {
      return res.status(403).json({error:'Cross-origin changes are prohibited'});
    }
  }
  next();
}
module.exports = privateShopAccess;
