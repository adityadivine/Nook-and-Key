const { HttpError } = require('./http');

const dayMilliseconds = 24 * 60 * 60 * 1000;
const maximumNights = 30;

function calendarDay(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, `Enter a valid ${label} date.`);
  }
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, `Enter a valid ${label} date.`);
  }
  return timestamp;
}

function quoteStay(listing, input, now = new Date()) {
  const start = calendarDay(input.checkin, 'check-in');
  const end = calendarDay(input.checkout, 'check-out');
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const nights = (end - start) / dayMilliseconds;
  if (start < today) throw new HttpError(400, 'Check-in must be today or later.');
  if (nights < 1 || nights > maximumNights) {
    throw new HttpError(400, `Choose a stay between 1 and ${maximumNights} nights.`);
  }
  if (typeof input.guests !== 'string' || !/^\d+$/.test(input.guests)) {
    throw new HttpError(400, 'Enter the number of guests.');
  }
  const guests = Number(input.guests);
  if (!Number.isSafeInteger(guests) || guests < 1 || !Number.isInteger(listing.guests) || guests > listing.guests) {
    throw new HttpError(400, 'Choose a guest count within the property capacity.');
  }
  const nightlyMinor = listing.priceMinor;
  if (!Number.isSafeInteger(nightlyMinor) || nightlyMinor < 1 || !Number.isSafeInteger(nightlyMinor * nights)) {
    throw new HttpError(400, 'A reliable nightly price is not available for this property.');
  }
  return {
    checkin: input.checkin, checkout: input.checkout, guests, nights,
    currency: 'INR', nightlyMinor, totalMinor: nightlyMinor * nights,
  };
}

module.exports = { quoteStay };
