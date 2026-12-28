function readConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const port = Number(env.PORT ?? 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  if (production && (!env.APP_ORIGIN || !env.MONGODB_URI)) {
    throw new Error('Production requires APP_ORIGIN and MONGODB_URI');
  }

  const url = new URL(env.APP_ORIGIN ?? `http://127.0.0.1:${port}`);
  if (url.origin === 'null' || !['http:', 'https:'].includes(url.protocol) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('APP_ORIGIN must be an HTTP(S) origin');
  }
  if (production && url.protocol !== 'https:') {
    throw new Error('Production APP_ORIGIN must use HTTPS');
  }

  const database = env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/nook_and_key';
  if (!/^mongodb(?:\+srv)?:\/\//.test(database)) {
    throw new Error('MONGODB_URI must be a MongoDB connection URI');
  }
  const demoBookings = !production && env.DEMO_BOOKINGS === 'true';
  return { production, demoBookings, port, origin: url.origin, secure: url.protocol === 'https:', database,
    host: env.HOST || '127.0.0.1' };
}

module.exports = { readConfig };
