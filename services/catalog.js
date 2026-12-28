const { HttpError } = require('./http');
const Listing = require('../models/listing');
const { sampleFor } = require('./sample-catalog');

const publicListings = { status: { $in: ['published', null] } };
const discoverableListings = {
  ...publicListings,
  title: { $type: 'string', $regex: /\S/ },
  location: { $type: 'string', $regex: /\S/ },
  country: { $type: 'string', $regex: /\S/ },
  price: { $gt: 0 },
};
const pageSize = 12;
const amenities = ['WiFi', 'Workspace', 'Pool', 'Parking', 'Air conditioning', 'Breakfast', 'Pets allowed', 'Step-free access'];
const sorts = {
  newest: { createdAt: -1, _id: -1 },
  lowest: { price: 1, _id: 1 },
  highest: { price: -1, _id: -1 },
};
const money = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const priceLabel = (value) => Number.isFinite(value) && value > 0 ? money.format(value) : 'Price unavailable';

function text(value, label, max, required = true) {
  if (value == null && !required) return '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) {
    throw new HttpError(400, `Enter ${label} using up to ${max} characters.`);
  }
  return value.trim();
}

function integer(value, label, min, max, fallback) {
  if ((value === '' || value == null) && fallback !== undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value) || Number(value) < min || Number(value) > max) {
    throw new HttpError(400, `Enter ${label} between ${min} and ${max}.`);
  }
  return Number(value);
}

function imageUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {
    return '';
  }
  return '';
}

function coverFor(stay) {
  const sample = sampleFor(stay);
  return {
    url: sample?.url || imageUrl(stay.image?.url),
    sample: Boolean(sample),
    category: stay.category || sample?.category,
  };
}

function listingInput(body) {
  const price = text(body.price, 'a nightly rate', 12);
  const match = /^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(price);
  if (!match) throw new HttpError(400, 'Enter a positive nightly rate with up to two decimal places.');
  const priceMinor = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  if (priceMinor < 1) throw new HttpError(400, 'Enter a nightly rate greater than zero.');
  if (!Listing.categories.includes(body.category)) throw new HttpError(400, 'Choose a stay type.');
  const url = imageUrl(text(body.image, 'an image address', 2000, false));
  if (body.image && !url) throw new HttpError(400, 'Use a secure HTTPS image address.');
  const selected = body.amenity === undefined ? [] : [body.amenity].flat();
  if (!selected.every((amenity) => amenities.includes(amenity))) {
    throw new HttpError(400, 'Choose amenities from the available options.');
  }
  return {
    title: text(body.title, 'a title', 100),
    description: text(body.description, 'a description', 4000),
    location: text(body.location, 'a city or region', 100),
    country: text(body.country, 'a country', 100),
    image: { url },
    priceMinor,
    price: priceMinor / 100,
    category: body.category,
    guests: integer(body.guests, 'guest capacity', 1, 30),
    bedrooms: integer(body.bedrooms, 'bedrooms', 0, 30),
    amenities: [...new Set(selected)],
  };
}

function searchInput(query) {
  const q = text(query.q, 'a destination or stay name', 80, false);
  const category = text(query.category, 'a stay type', 30, false);
  if (category && !Listing.categories.includes(category)) throw new HttpError(400, 'Choose a supported stay type.');
  const sort = text(query.sort, 'a sort order', 12, false) || 'newest';
  if (!Object.hasOwn(sorts, sort)) throw new HttpError(400, 'Choose a supported sort order.');
  const guests = integer(query.guests, 'guest count', 1, 30, '');
  const min = integer(query.min, 'a minimum price', 1, 999999, '');
  const max = integer(query.max, 'a maximum price', 1, 999999, '');
  const page = integer(query.page, 'a page number', 1, 250, 1);
  if (min && max && min > max) throw new HttpError(400, 'Enter a minimum price below the maximum.');
  return { q, category, guests, min, max, sort, page };
}

function searchFilter(input) {
  const filter = { ...discoverableListings };
  if (input.q) {
    const escaped = input.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(escaped, 'i');
    filter.$or = ['title', 'country', 'location'].map((field) => ({ [field]: match }));
  }
  if (input.category) filter.category = input.category;
  if (input.guests) filter.guests = { $gte: input.guests };
  if (input.min || input.max) {
    filter.price = { ...(input.min && { $gte: input.min }), ...(input.max && { $lte: input.max }) };
  }
  return filter;
}

function searchUrl(input, page) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...input, page })) {
    if (value && !(key === 'page' && value === 1)) query.set(key, value);
  }
  return `/listings?${query}`;
}

module.exports = { listingInput, searchInput, searchFilter, publicListings, discoverableListings, searchUrl, pageSize,
  sorts, amenities, priceLabel, imageUrl, coverFor };
