const { test } = require('node:test');
const assert = require('node:assert/strict');
const { quoteStay } = require('../services/quotes');

test('quotes use integer minor units for calendar nights and validate capacity', () => {
  const listing = { priceMinor: 12345, guests: 3 };
  const input = { checkin: '2030-02-27', checkout: '2030-03-02', guests: '2' };
  const now = new Date('2030-02-20T23:00:00Z');
  assert.deepEqual(quoteStay(listing, input, now), {
    checkin: '2030-02-27', checkout: '2030-03-02', guests: 2, nights: 3,
    currency: 'INR', nightlyMinor: 12345, totalMinor: 37035,
  });
  for (const invalid of [
    { ...input, checkin: '2030-02-30' },
    { ...input, checkout: '2030-02-27' },
    { ...input, checkout: '2030-04-01' },
    { ...input, guests: '4' },
    { ...input, guests: '1.5' },
  ]) assert.throws(() => quoteStay(listing, invalid, now), { status: 400 });
  assert.throws(() => quoteStay({ price: 123, guests: 3 }, input, now), { status: 400 });
});
