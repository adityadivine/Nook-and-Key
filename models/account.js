const { Schema, model } = require('mongoose');

const userSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  roles: { type: [String], enum: ['traveler', 'host', 'admin'], default: ['traveler'] },
}, { timestamps: true });

const sessionSchema = new Schema({
  tokenHash: { type: String, required: true, unique: true },
  csrf: { type: String, required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true });

module.exports = { User: model('User', userSchema), Session: model('Session', sessionSchema) };
