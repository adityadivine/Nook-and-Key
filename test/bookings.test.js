const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createHash } = require('node:crypto');
const { once } = require('node:events');
const mongoose = require('mongoose');
const Listing = require('../models/listing');
const { Booking, BookedNight } = require('../models/booking');
const { createDemoBooking, cancelDemoBooking } = require('../services/bookings');
const { createApp } = require('../app');
const { readConfig } = require('../config');
const { User, Session } = require('../models/account');

const uri = process.env.TEST_REPLICA_URI;

test('concurrent reservations allocate each night once and cancellation releases dates', { skip: !uri }, async () => {
  const dbName = `nook_booking_test_${randomUUID().replaceAll('-', '')}`;
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10000 });
  let server;
  try {
    await Promise.all([Listing.init(), Booking.init(), BookedNight.init(), User.init(), Session.init()]);
    const host = new mongoose.Types.ObjectId();
    const travelerA = new mongoose.Types.ObjectId();
    const travelerB = new mongoose.Types.ObjectId();
    const listing = await Listing.create({ title: 'Transaction test stay', description: 'Test',
      location: 'Test', country: 'Test', owner: host, status: 'published',
      price: 1000, priceMinor: 100000, guests: 3, bedrooms: 1 });
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 10);
    const checkin = tomorrow.toISOString().slice(0, 10);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 2);
    const checkout = tomorrow.toISOString().slice(0, 10);
    const input = { checkin, checkout, guests: '2', nightlyMinor: '100000' };
    const attempts = await Promise.allSettled([
      createDemoBooking({ traveler: travelerA, listingId: listing._id, input: { ...input, requestKey: 'a'.repeat(32) } }),
      createDemoBooking({ traveler: travelerB, listingId: listing._id, input: { ...input, requestKey: 'b'.repeat(32) } }),
    ]);
    const successes = attempts.filter((attempt) => attempt.status === 'fulfilled');
    const failures = attempts.filter((attempt) => attempt.status === 'rejected');
    assert.equal(successes.length, 1);
    assert.equal(failures.length, 1);
    assert.equal(failures[0].reason.status, 409);
    assert.equal(await Booking.countDocuments(), 1);
    assert.equal(await BookedNight.countDocuments(), 2);
    const booking = successes[0].value;
    const repeated = await createDemoBooking({ traveler: booking.traveler, listingId: listing._id,
      input: { ...input, requestKey: booking.requestKey } });
    assert.equal(String(repeated._id), String(booking._id));
    await assert.rejects(cancelDemoBooking(host, booking._id), { status: 404 });
    await cancelDemoBooking(booking.traveler, booking._id);
    await cancelDemoBooking(booking.traveler, booking._id);
    assert.equal(await BookedNight.countDocuments(), 0);
    const nextTraveler = String(booking.traveler) === String(travelerA) ? travelerB : travelerA;
    await createDemoBooking({ traveler: nextTraveler, listingId: listing._id,
      input: { ...input, requestKey: 'c'.repeat(32) } });
    assert.equal(await BookedNight.countDocuments(), 2);
    await assert.rejects(createDemoBooking({ traveler: host, listingId: listing._id,
      input: { ...input, requestKey: 'd'.repeat(32) } }), { status: 400 });

    const traveler = await User.create({ name: 'Route traveler', email: 'route@example.com',
      passwordHash: 'unused', roles: ['traveler'] });
    const token = 'e'.repeat(64);
    const csrf = 'f'.repeat(64);
    await Session.create({ tokenHash: createHash('sha256').update(token).digest('hex'),
      csrf, userId: traveler._id, expiresAt: new Date(Date.now() + 60000) });
    const config = readConfig({ DEMO_BOOKINGS: 'true' });
    server = createApp(config).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const cookie = `nook-and-key=${token}`;
    const get = (url) => fetch(base + url, { headers: { cookie }, redirect: 'manual' });
    const post = (url, fields) => fetch(base + url, { method: 'POST',
      headers: { cookie, origin: config.origin }, body: new URLSearchParams(fields), redirect: 'manual' });
    const later = new Date(`${checkout}T00:00:00Z`);
    const secondCheckin = later.toISOString().slice(0, 10);
    later.setUTCDate(later.getUTCDate() + 1);
    const secondCheckout = later.toISOString().slice(0, 10);
    const estimate = await get(`/listings/${listing.id}/estimate?checkin=${secondCheckin}&checkout=${secondCheckout}&guests=1`);
    assert.equal(estimate.status, 200);
    const estimateHtml = await estimate.text();
    assert.match(estimateHtml, /No payment is taken/);
    const requestKey = estimateHtml.match(/name="requestKey" value="([a-f0-9]{32})"/)[1];
    const payload = { _csrf: csrf, listingId: listing.id, requestKey, checkin: secondCheckin,
      checkout: secondCheckout, guests: '1', nightlyMinor: '100000' };
    assert.equal((await post('/reservations', { ...payload, _csrf: '' })).status, 403);
    const response = await post('/reservations', payload);
    assert.equal(response.status, 303);
    const reservationUrl = response.headers.get('location');
    assert.match(await (await get(reservationUrl)).text(), /No payment has been taken/);
    assert.equal((await post(`${reservationUrl}/cancel`, { _csrf: csrf })).status, 303);
    assert.match(await (await get(reservationUrl)).text(), /cancelled/);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
