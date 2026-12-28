const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readConfig } = require('../config');
const { searchInput, searchFilter, listingInput, imageUrl } = require('../services/catalog');
const { hashPassword, verifyPassword } = require('../services/accounts');

test('search escapes punctuation and validates sortable and numeric filters', () => {
  const result = searchFilter(searchInput({ q: 'Stay (East).*', guests: '3', min: '600', sort: 'lowest' }));
  assert.ok(result.$or[0].title.test('A Stay (East).*'));
  assert.ok(!result.$or[0].title.test('Stay East'));
  assert.deepEqual(result.guests, { $gte: 3 });
  assert.deepEqual(result.price, { $gte: 600 });
  assert.throws(() => searchInput({ sort: 'constructor' }), { status: 400 });
  assert.throws(() => searchInput({ q: ['Paris', 'Rome'] }), { status: 400 });
  assert.throws(() => searchInput({ min: '100', max: '50' }), { status: 400 });
});

test('listing input converts minor units and ignores ownership fields', () => {
  const body = { title: 'A stay', description: 'Near the lake', location: 'Terni', country: 'Italy',
    price: '95.07', category: 'Cabin', guests: '2', bedrooms: '1', amenity: ['WiFi', 'WiFi'],
    owner: 'untrusted', status: 'published' };
  const result = listingInput(body);
  assert.equal(result.priceMinor, 9507);
  assert.deepEqual(result.amenities, ['WiFi']);
  assert.ok(!Object.hasOwn(result, 'owner') && !Object.hasOwn(result, 'status'));
  assert.throws(() => listingInput({ ...body, price: '1.005' }), { status: 400 });
  assert.equal(imageUrl('http://example.org/image.jpg'), '');
  assert.equal(imageUrl('https://name:pass@example.org/image.jpg'), '');
});

test('password hashing is salted and verifies credentials', async () => {
  const password = 'a longer fixture password';
  const stored = await hashPassword(password);
  assert.notEqual(stored, await hashPassword(password));
  assert.ok(await verifyPassword(password, stored));
  assert.ok(!await verifyPassword('different password', stored));
  assert.ok(!await verifyPassword(password));
});

test('production origin must be explicitly configured and use HTTPS', () => {
  assert.throws(() => readConfig({ NODE_ENV: 'production' }), /requires/);
  assert.throws(() => readConfig({ NODE_ENV: 'production', APP_ORIGIN: 'http://example.org',
    MONGODB_URI: 'mongodb://127.0.0.1/dev' }), /HTTPS/);
  assert.equal(readConfig({ NODE_ENV: 'production', APP_ORIGIN: 'https://example.org',
    MONGODB_URI: 'mongodb://127.0.0.1/dev', DEMO_BOOKINGS: 'true' }).demoBookings, false);
  assert.equal(readConfig({ DEMO_BOOKINGS: 'true' }).demoBookings, true);
});
