const { pool } = require('../db');

const COOKIE_NAME = 'admin_session';
const SESSION_HOURS = 24;

async function requireAdmin(req, res, next) {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'Not signed in' });

  const { rows } = await pool.query(
    `SELECT token FROM admin_sessions WHERE token = $1 AND expires_at > now()`,
    [token]
  );
  if (rows.length === 0) return res.status(401).json({ error: 'Session expired' });

  next();
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_HOURS * 60 * 60 * 1000,
  };
}

module.exports = { requireAdmin, COOKIE_NAME, SESSION_HOURS, cookieOptions };
