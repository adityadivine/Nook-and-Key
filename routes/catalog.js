const { Router } = require('express');
const { isObjectIdOrHexString } = require('mongoose');
const Listing = require('../models/listing');
const { HttpError } = require('../services/http');
const { requireUser, requireCsrf } = require('../services/accounts');
const { listingInput, searchInput, searchFilter, publicListings, pageSize, sorts, searchUrl } = require('../services/catalog');

const router = Router();
const projection = 'title description price priceMinor image location country category guests bedrooms amenities status owner';

function requireHost(req, res, next) {
  if (!req.user.roles.includes('host')) throw new HttpError(403, 'Enable hosting from your account to manage listings.');
  next();
}

function listingId(req) {
  if (!isObjectIdOrHexString(req.params.id)) throw new HttpError(404, 'This stay could not be found.');
  return req.params.id;
}

function ownedListing(req) {
  return { _id: listingId(req), owner: req.user._id, status: { $ne: 'archived' } };
}

async function manage(req, res, callback) {
  try {
    await callback(listingInput(req.body ?? {}));
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 400) throw error;
    const value = {};
    for (const field of ['title', 'description', 'location', 'country', 'category', 'price', 'guests', 'bedrooms']) {
      if (typeof req.body?.[field] === 'string') value[field] = req.body[field].slice(0, 4000);
    }
    value._id = req.params.id;
    value.image = { url: typeof req.body?.image === 'string' ? req.body.image.slice(0, 2000) : '' };
    value.amenities = [req.body?.amenity].flat();
    res.status(400).render('listings/form', { listing: value, error: error.message });
  }
}

router.get('/listings', async (req, res) => {
  const input = searchInput(req.query);
  const items = await Listing.find(searchFilter(input)).select(projection).sort(sorts[input.sort])
    .skip((input.page - 1) * pageSize).limit(pageSize + 1).maxTimeMS(2000).lean();
  res.render('listings/index', { input, items: items.slice(0, pageSize),
    previous: input.page > 1 ? searchUrl(input, input.page - 1) : '',
    next: items.length > pageSize && input.page < 250 ? searchUrl(input, input.page + 1) : '' });
});

router.get('/listings/new', requireUser, requireHost, (req, res) => {
  res.render('listings/form', { listing: {}, error: '' });
});

router.post('/listings', requireUser, requireHost, requireCsrf, async (req, res) => {
  await manage(req, res, async (fields) => {
    const listing = await Listing.create({ ...fields, owner: req.user._id, status: 'draft' });
    res.redirect(303, `/listings/${listing.id}`);
  });
});

router.get('/listings/:id', async (req, res) => {
  const id = listingId(req);
  const scope = req.user ? { $or: [publicListings, { owner: req.user._id, status: 'draft' }] } : publicListings;
  const listing = await Listing.findOne({ _id: id, ...scope }).select(projection).maxTimeMS(2000).lean();
  if (!listing) throw new HttpError(404, 'This stay could not be found.');
  const editable = Boolean(req.user && String(listing.owner) === String(req.user._id));
  res.render('listings/show', { listing, editable });
});

router.get('/listings/:id/edit', requireUser, requireHost, async (req, res) => {
  const listing = await Listing.findOne(ownedListing(req)).lean();
  if (!listing) throw new HttpError(404, 'This listing could not be found in your account.');
  res.render('listings/form', { listing, error: '' });
});

router.post('/listings/:id/edit', requireUser, requireHost, requireCsrf, async (req, res) => {
  await manage(req, res, async (fields) => {
    const listing = await Listing.findOneAndUpdate(ownedListing(req), { $set: fields }, { runValidators: true });
    if (!listing) throw new HttpError(404, 'This listing could not be found in your account.');
    res.redirect(303, `/listings/${listing.id}`);
  });
});

for (const [action, from, to] of [
  ['publish', 'draft', 'published'],
  ['unpublish', 'published', 'draft'],
  ['archive', ['draft', 'published'], 'archived'],
]) {
  router.post(`/listings/:id/${action}`, requireUser, requireHost, requireCsrf, async (req, res) => {
    const listing = await Listing.findOneAndUpdate({ ...ownedListing(req), status: { $in: [].concat(from) } },
      { $set: { status: to } });
    if (!listing) throw new HttpError(404, 'This action is unavailable for the listing.');
    res.redirect(303, action === 'archive' ? '/account' : `/listings/${listing.id}`);
  });
}

module.exports = router;
