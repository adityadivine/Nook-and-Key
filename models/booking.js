const { Schema, model } = require('mongoose');

const bookingSchema = new Schema({
  traveler: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  listing: { type: Schema.Types.ObjectId, ref: 'Listing', required: true },
  reference: { type: String, required: true, unique: true },
  requestKey: { type: String, required: true },
  listingTitle: { type: String, required: true },
  checkin: { type: String, required: true },
  checkout: { type: String, required: true },
  guests: { type: Number, required: true },
  nights: { type: Number, required: true },
  nightlyMinor: { type: Number, required: true },
  totalMinor: { type: Number, required: true },
  status: { type: String, enum: ['confirmed', 'cancelled'], required: true },
}, { timestamps: true });
bookingSchema.index({ traveler: 1, requestKey: 1 }, { unique: true });

const nightSchema = new Schema({
  listing: { type: Schema.Types.ObjectId, ref: 'Listing', required: true },
  date: { type: String, required: true },
  booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
});
nightSchema.index({ listing: 1, date: 1 }, { unique: true });

module.exports = { Booking: model('Booking', bookingSchema), BookedNight: model('BookedNight', nightSchema) };
