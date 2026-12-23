// Vercel serverless function: the RYE free tournament ranges (api/_rye-free.js), for the owner and
// users with the RYE switch on only.
const RANGES = require('./_rye-free.js');
const {ryeDenied} = require('./_rye-auth.js');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET'){ res.status(405).json({error:'GET only'}); return; }
  const no = await ryeDenied(req);
  if (no){ res.status(no.status).json({error:no.error}); return; }
  res.status(200).json(RANGES);
};
