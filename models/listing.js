const { Schema, model } = require('mongoose');

const categories = ['Hotel', 'Apartment', 'Villa', 'Resort', 'Hostel', 'Cabin', 'Homestay', 'Guesthouse', 'Unique stay'];

const listingSchema = new Schema({
  title: { type: String, required: true, maxlength: 100 },
  description: { type: String, required: true, maxlength: 4000 },
  image: { url: String, filename: String },
  filename: String,
  price: { type: Number, required: true, min: 0 }, // INR major units for legacy compatibility.
  priceMinor: { type: Number, min: 1, validate: Number.isSafeInteger },
  location: { type: String, required: true, maxlength: 100 },
  country: { type: String, required: true, maxlength: 100 },
  category: { type: String, enum: categories },
  guests: { type: Number, min: 1, max: 30 },
  bedrooms: { type: Number, min: 0, max: 30 },
  amenities: { type: [String], default: undefined },
  owner: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  status: { type: String, enum: ['draft', 'published', 'archived'] },
  seedKey: { type: String, unique: true, sparse: true },
  reservationRevision: { type: Number, default: 0 },
}, { timestamps: true });

listingSchema.index({ status: 1, price: 1, _id: 1 });
listingSchema.index({ status: 1, createdAt: -1, _id: -1 });
listingSchema.index({ status: 1, country: 1 });

module.exports = model('Listing', listingSchema);
module.exports.categories = categories;
