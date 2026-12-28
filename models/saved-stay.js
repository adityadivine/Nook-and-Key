const { Schema, model } = require('mongoose');

const savedStaySchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  listingId: { type: Schema.Types.ObjectId, ref: 'Listing', required: true },
}, { timestamps: true });

savedStaySchema.index({ userId: 1, listingId: 1 }, { unique: true });
savedStaySchema.index({ userId: 1, createdAt: -1 });

module.exports = model('SavedStay', savedStaySchema);
