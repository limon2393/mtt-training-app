// Vercel serverless function: returns the private RYE course notes (api/_course-notes.js, not a
// public file or route) to the owner and to users the admin switched RYE on for.
const NOTES = require('./_course-notes.js');
const {ryeDenied} = require('./_rye-auth.js');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET'){ res.status(405).json({error:'GET only'}); return; }
  const no = await ryeDenied(req);
  if (no){ res.status(no.status).json({error:no.error}); return; }
  res.status(200).json(NOTES);
};
