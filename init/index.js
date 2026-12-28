const mongoose = require('mongoose');
const { readConfig } = require('../config');
const Listing = require('../models/listing');
const { data } = require('./data');

async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Sample records are for development only');
  try {
    await mongoose.connect(readConfig().database, { serverSelectionTimeoutMS: 5000 });
    await Listing.init();
    const operations = data.map((listing, index) => ({
      updateOne: {
        filter: { $or: [{ seedKey: `sample-v1-${index + 1}` },
          { title: listing.title, location: listing.location, country: listing.country, seedKey: { $exists: false } }] },
        update: { $setOnInsert: { ...listing, seedKey: `sample-v1-${index + 1}`,
          priceMinor: Math.round(listing.price * 100),
          status: 'published', createdAt: new Date(), updatedAt: new Date() } },
        upsert: true,
        timestamps: false,
      },
    }));
    const result = await Listing.bulkWrite(operations);
    console.log(`Inserted ${result.upsertedCount} sample stays; ${result.matchedCount} already existed.`);
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((error) => {
  console.error(`Seed failed (${error.name}). Check the development MongoDB connection and seed indexes.`);
  process.exitCode = 1;
});
