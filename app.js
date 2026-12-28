const express = require('express');
const mongoose = require('mongoose');
const helmet = require('helmet');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { readConfig } = require('./config');
const { sessionMiddleware } = require('./services/accounts');
const { HttpError, requireOrigin } = require('./services/http');
const { publicListings, priceLabel, imageUrl, amenities } = require('./services/catalog');
const Listing = require('./models/listing');
const { User, Session } = require('./models/account');
const { accountsRouter } = require('./routes/accounts');
const catalogRouter = require('./routes/catalog');

function createApp(config = readConfig()) {
  const app = express();
  const sessions = sessionMiddleware(config);
  app.disable('x-powered-by');
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  Object.assign(app.locals, { priceLabel, imageUrl, amenities, categories: Listing.categories });
  app.use(helmet({
    contentSecurityPolicy: {
      directives: { imgSrc: ["'self'", 'https:'], upgradeInsecureRequests: config.secure ? [] : null },
    },
    strictTransportSecurity: config.secure ? undefined : false,
    referrerPolicy: { policy: 'no-referrer' },
  }));
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.set('X-Request-ID', req.requestId);
    res.locals.viewer = null;
    res.locals.csrf = '';
    next();
  });
  app.use(express.static(path.join(__dirname, 'public'), { maxAge: config.production ? '1h' : 0 }));
  app.get('/healthz', (req, res) => res.json({ status: 'ok' }));
  app.get('/readyz', async (req, res) => {
    try {
      if (mongoose.connection.readyState !== 1) throw new Error('Database disconnected');
      await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 1000 });
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });

  app.use(requireOrigin(config.origin));
  app.use(express.urlencoded({ extended: false, limit: '24kb', parameterLimit: 40, inflate: false }));
  app.use((req, res, next) => {
    if (mongoose.connection.readyState !== 1) throw new HttpError(503, 'The catalog is temporarily unavailable.');
    next();
  });
  app.use(sessions.load);
  app.get('/', async (req, res) => {
    const [stays, destinations] = await Promise.all([
      Listing.find(publicListings).select('title price image location country category').sort({ createdAt: -1, _id: -1 })
        .limit(4).maxTimeMS(2000).lean(),
      Listing.aggregate([
        { $match: { ...publicListings, country: { $type: 'string', $ne: '' } } },
        { $sort: { _id: -1 } },
        { $group: { _id: '$country', total: { $sum: 1 }, image: { $first: '$image.url' } } },
        { $sort: { total: -1, _id: 1 } },
        { $limit: 3 },
      ]).option({ maxTimeMS: 2000 }),
    ]);
    res.render('home', { stays, destinations });
  });
  app.use(accountsRouter(sessions));
  app.use(catalogRouter);
  app.use((req, res, next) => next(new HttpError(404, 'We couldn’t find that page.')));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const unavailable = ['MongoServerSelectionError', 'MongoNetworkError', 'MongoOperationTimeoutError'].includes(error.name);
    const status = error instanceof HttpError ? error.status
      : unavailable ? 503 : [400, 413, 415].includes(error.status) ? error.status : 500;
    if (status >= 500) {
      console.error(JSON.stringify({ level: 'error', event: 'request_failed', requestId: req.requestId,
        method: req.method, status, error: error.name }));
    }
    const message = error instanceof HttpError ? error.message
      : status === 503 ? 'We couldn’t reach the catalog. Try again in a moment.'
      : status < 500 ? 'We couldn’t read your request. Check the form and try again.'
      : 'Something went wrong. Please try again.';
    res.set('Cache-Control', 'no-store').status(status).render('error', {
      status, message, requestId: req.requestId, retryable: req.method === 'GET' && status >= 500,
    });
  });
  return app;
}

async function start() {
  const config = readConfig();
  mongoose.set('bufferCommands', false);
  await mongoose.connect(config.database, { serverSelectionTimeoutMS: 5000, maxPoolSize: 20 });
  await Promise.all([Listing.init(), User.init(), Session.init()]);
  const server = createApp(config).listen(config.port, config.host, () => {
    console.log(JSON.stringify({ event: 'listening', port: config.port, host: config.host }));
  });
  server.once('error', async (error) => {
    console.error(JSON.stringify({ event: 'listen_failed', code: error.code }));
    await mongoose.disconnect();
    process.exitCode = 1;
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.close(async () => mongoose.disconnect());
    });
  }
}

if (require.main === module) {
  start().catch(async (error) => {
    console.error(JSON.stringify({ event: 'startup_failed', error: error.name }));
    await mongoose.disconnect();
    process.exitCode = 1;
  });
}

module.exports = { createApp };
