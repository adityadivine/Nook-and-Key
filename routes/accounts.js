const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { User, Session } = require('../models/account');
const Listing = require('../models/listing');
const SavedStay = require('../models/saved-stay');
const { publicListings } = require('../services/catalog');
const { HttpError } = require('../services/http');
const { credentials, hashPassword, verifyPassword, requireUser, requireCsrf } = require('../services/accounts');

function accountsRouter(sessions) {
  const router = Router();
  const authLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => { throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.'); },
  });

  for (const mode of ['login', 'register']) {
    router.get(`/${mode}`, (req, res) => {
      if (req.user) return res.redirect('/account');
      res.set('Cache-Control', 'no-store').render('account/form', { mode, error: '', email: '', name: '' });
    });
    router.post(`/${mode}`, authLimit, async (req, res) => {
      if (req.user) return res.redirect(303, '/account');
      res.set('Cache-Control', 'no-store');
      try {
        const input = credentials(req.body, mode === 'register');
        let user;
        if (mode === 'register') {
          const passwordHash = await hashPassword(input.password);
          user = await User.create({ email: input.email, name: input.name, passwordHash });
        } else {
          user = await User.findOne({ email: input.email }).select('+passwordHash');
          if (!await verifyPassword(input.password, user?.passwordHash)) {
            throw new HttpError(401, 'That email and password did not match.');
          }
        }
        await sessions.issue(res, user._id);
        res.redirect(303, '/account');
      } catch (error) {
        if (!(error instanceof HttpError) && error.code !== 11000) throw error;
        res.status(error.status ?? 409).render('account/form', {
          mode, error: error.code === 11000 ? 'Unable to register with that address. Try signing in.' : error.message,
          email: typeof req.body?.email === 'string' ? req.body.email.slice(0, 254) : '',
          name: typeof req.body?.name === 'string' ? req.body.name.slice(0, 80) : '',
        });
      }
    });
  }

  router.get('/account', requireUser, async (req, res) => {
    const [listings, saves] = await Promise.all([
      Listing.find({ owner: req.user._id, status: { $ne: 'archived' } })
        .sort({ updatedAt: -1 }).limit(50).select('title status').lean(),
      SavedStay.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(100)
        .populate({ path: 'listingId', match: publicListings,
          select: 'title location country price category image owner seedKey',
          transform: (listing, id) => listing || { _id: id, unavailable: true } }).lean(),
    ]);
    res.render('account/index', { listings, saves });
  });
  router.post('/account/host', requireUser, requireCsrf, async (req, res) => {
    await User.updateOne({ _id: req.user._id }, { $addToSet: { roles: 'host' } });
    res.redirect(303, '/listings/new');
  });
  router.post('/logout', requireUser, requireCsrf, async (req, res) => {
    await Session.deleteOne({ _id: req.session._id });
    sessions.clear(res);
    res.redirect(303, '/');
  });
  router.post('/logout-all', requireUser, requireCsrf, async (req, res) => {
    await Session.deleteMany({ userId: req.user._id });
    sessions.clear(res);
    res.redirect(303, '/');
  });
  return router;
}

module.exports = { accountsRouter };
