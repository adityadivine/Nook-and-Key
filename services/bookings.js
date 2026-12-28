const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const Listing = require('../models/listing');
const { Booking, BookedNight } = require('../models/booking');
const { quoteStay } = require('./quotes');
const { HttpError } = require('./http');

function validRequestKey(key) {
  return typeof key === 'string' && /^[a-f0-9]{32}$/.test(key);
}

async function createDemoBooking({ traveler, listingId, input }) {
  if (!validRequestKey(input.requestKey)) throw new HttpError(400, 'Reload the estimate and try again.');
  const existing = await Booking.findOne({ traveler, requestKey: input.requestKey }).lean();
  if (existing) {
    if (String(existing.listing) !== String(listingId) || existing.checkin !== input.checkin ||
        existing.checkout !== input.checkout || String(existing.guests) !== input.guests) {
      throw new HttpError(409, 'This request was already used for another stay.');
    }
    return existing;
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const listing = await Listing.findOneAndUpdate(
        { _id: listingId, status: 'published', owner: { $exists: true, $ne: null }, seedKey: { $exists: false } },
        { $inc: { reservationRevision: 1 } }, { returnDocument: 'after', session });
      if (!listing) throw new HttpError(404, 'This stay is not accepting reservations.');
      if (String(listing.owner) === String(traveler)) throw new HttpError(400, 'You cannot reserve your own stay.');
      const quote = quoteStay(listing, input);
      if (String(quote.nightlyMinor) !== input.nightlyMinor) {
        throw new HttpError(409, 'The nightly price changed. Please calculate a new estimate.');
      }
      const [booking] = await Booking.create([{
        traveler, listing: listing._id, reference: randomBytes(8).toString('hex').toUpperCase(),
        requestKey: input.requestKey, listingTitle: listing.title, status: 'confirmed', ...quote,
      }], { session });
      const start = Date.parse(`${quote.checkin}T00:00:00.000Z`);
      const nights = Array.from({ length: quote.nights }, (_, index) => ({
        listing: listing._id, booking: booking._id,
        date: new Date(start + index * 86400000).toISOString().slice(0, 10),
      }));
      await BookedNight.insertMany(nights, { session });
      result = booking.toObject();
    });
    return result;
  } catch (error) {
    if (error.code === 11000) {
      const duplicate = await Booking.findOne({ traveler, requestKey: input.requestKey }).lean();
      if (duplicate && String(duplicate.listing) === String(listingId) &&
          duplicate.checkin === input.checkin && duplicate.checkout === input.checkout &&
          String(duplicate.guests) === input.guests) return duplicate;
      throw new HttpError(409, 'Those dates are no longer available. Choose different dates.');
    }
    if (error.code === 20 || error.codeName === 'IllegalOperation') {
      throw new HttpError(503, 'Reservations require a transaction-enabled database.');
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

async function cancelDemoBooking(traveler, id) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const booking = await Booking.findOneAndUpdate(
        { _id: id, traveler, status: 'confirmed' }, { $set: { status: 'cancelled' } },
        { returnDocument: 'after', session });
      if (!booking) {
        const cancelled = await Booking.exists({ _id: id, traveler, status: 'cancelled' }).session(session);
        if (!cancelled) throw new HttpError(404, 'This reservation could not be found.');
        return;
      }
      await BookedNight.deleteMany({ booking: booking._id }, { session });
    });
  } catch (error) {
    if (error.code === 20 || error.codeName === 'IllegalOperation') {
      throw new HttpError(503, 'Reservations require a transaction-enabled database.');
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

module.exports = { createDemoBooking, cancelDemoBooking };
