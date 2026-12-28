const { randomBytes, scrypt, timingSafeEqual, createHash } = require('node:crypto');
const { promisify } = require('node:util');
const { User, Session } = require('../models/account');
const { HttpError } = require('./http');

const derive = promisify(scrypt);
const passwordOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const ttl = 7 * 24 * 60 * 60 * 1000;
const makeToken = () => randomBytes(32).toString('hex');
const tokenHash = (token) => createHash('sha256').update(token).digest('hex');

async function hashPassword(password) {
  const salt = randomBytes(16);
  const digest = await derive(password, salt, 64, passwordOptions);
  return `${salt.toString('hex')}:${digest.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [salt, digest] = stored?.split(':') ?? ['0'.repeat(32), '0'.repeat(128)];
  const candidate = await derive(password, Buffer.from(salt, 'hex'), 64, passwordOptions);
  return timingSafeEqual(candidate, Buffer.from(digest, 'hex')) && Boolean(stored);
}

function credentials(body, registration = false) {
  const { name, email, password } = body ?? {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if (typeof password !== 'string' || password.length < (registration ? 12 : 1) || password.length > 128) {
    throw new HttpError(400, registration ? 'Use a password between 12 and 128 characters.' : 'Enter your password.');
  }
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (registration && (!cleanName || cleanName.length > 80)) {
    throw new HttpError(400, 'Enter a name of up to 80 characters.');
  }
  return { name: cleanName, email: normalizedEmail, password };
}

function sessionMiddleware(config) {
  const name = config.secure ? '__Host-nook-and-key' : 'nook-and-key';
  const options = { httpOnly: true, secure: config.secure, sameSite: 'lax', path: '/' };

  return {
    async load(req, res, next) {
      res.locals.viewer = null;
      res.locals.csrf = '';
      const cookies = req.get('cookie')?.split(/;\s*/) ?? [];
      const token = cookies.find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
      if (token) res.set('Cache-Control', 'private, no-store');
      if (/^[a-f0-9]{64}$/.test(token ?? '')) {
        const session = await Session.findOne({ tokenHash: tokenHash(token), expiresAt: { $gt: new Date() } })
          .populate('userId', 'name email roles').lean();
        if (session?.userId) {
          req.session = session;
          req.user = res.locals.viewer = session.userId;
          res.locals.csrf = session.csrf;
        }
      }
      next();
    },
    async issue(res, userId) {
      const token = makeToken();
      await Session.create({ tokenHash: tokenHash(token), csrf: makeToken(),
        userId, expiresAt: new Date(Date.now() + ttl) });
      res.cookie(name, token, { ...options, maxAge: ttl });
    },
    clear(res) {
      res.clearCookie(name, options);
    },
  };
}

function requireUser(req, res, next) {
  if (!req.user) return res.redirect(303, '/login');
  next();
}

function requireCsrf(req, res, next) {
  const csrf = req.body?._csrf;
  if (!req.session || typeof csrf !== 'string' || !/^[a-f0-9]{64}$/.test(csrf) ||
      !timingSafeEqual(Buffer.from(csrf), Buffer.from(req.session.csrf))) {
    throw new HttpError(403, 'This form expired. Reopen the page and try again.');
  }
  next();
}

module.exports = { credentials, hashPassword, verifyPassword, sessionMiddleware, requireUser, requireCsrf };
