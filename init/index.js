const mongoose = require('mongoose');
const { readConfig } = require('../config');
const Listing = require('../models/listing');
const { samples } = require('../services/sample-catalog');

async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Sample records are for development only');
  try {
    await mongoose.connect(readConfig().database, { serverSelectionTimeoutMS: 5000 });
    await Listing.init();
    const operations = samples.map(({ listing, key, url, category }) => ({
      updateOne: {
        filter: { $or: [{ seedKey: key },
          { title: listing.title, location: listing.location, country: listing.country, seedKey: { $exists: false } }] },
        update: { $setOnInsert: { ...listing, seedKey: key, image: { ...listing.image, url }, category,
          priceMinor: Math.round(listing.price * 100),
          status: 'published', createdAt: new Date(), updatedAt: new Date() } },
        upsert: true,
        timestamps: false,
      },
    }));
    const result = await Listing.bulkWrite(operations);
    await Listing.bulkWrite(samples.map(({ listing, key, url, category }) => ({
      updateOne: {
        filter: { title: listing.title, location: listing.location, country: listing.country,
          owner: null, 'image.url': listing.image.url,
          $or: [{ seedKey: key }, { seedKey: { $exists: false } }] },
        update: { $set: { 'image.url': url, seedKey: key, category } },
        timestamps: false,
      },
    })));
    console.log(`Inserted ${result.upsertedCount} sample stays; ${result.matchedCount} already existed.`);
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((error) => {
  console.error(`Seed failed (${error.name}). Check the development MongoDB connection and seed indexes.`);
  process.exitCode = 1;
});
