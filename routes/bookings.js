const { Router } = require('express');
const { isObjectIdOrHexString } = require('mongoose');
const { Booking } = require('../models/booking');
const { requireUser, requireCsrf } = require('../services/accounts');
const { createDemoBooking, cancelDemoBooking } = require('../services/bookings');
const { HttpError } = require('../services/http');

function bookingsRouter(config) {
  const router = Router();
  router.get('/reservations', requireUser, async (req, res) => {
    const bookings = await Booking.find({ traveler: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
    res.render('bookings/index', { bookings });
  });
  router.post('/reservations', requireUser, requireCsrf, async (req, res) => {
    if (!config.demoBookings) throw new HttpError(404, 'Reservations are not available.');
    if (!isObjectIdOrHexString(req.body.listingId)) throw new HttpError(400, 'Select a valid stay.');
    const booking = await createDemoBooking({ traveler: req.user._id, listingId: req.body.listingId, input: req.body });
    res.redirect(303, `/reservations/${booking._id}`);
  });
  router.get('/reservations/:id', requireUser, async (req, res) => {
    if (!isObjectIdOrHexString(req.params.id)) throw new HttpError(404, 'This reservation could not be found.');
    const booking = await Booking.findOne({ _id: req.params.id, traveler: req.user._id }).lean();
    if (!booking) throw new HttpError(404, 'This reservation could not be found.');
    res.render('bookings/show', { booking });
  });
  router.post('/reservations/:id/cancel', requireUser, requireCsrf, async (req, res) => {
    if (!config.demoBookings) throw new HttpError(404, 'Reservations are not available.');
    if (!isObjectIdOrHexString(req.params.id)) throw new HttpError(404, 'This reservation could not be found.');
    await cancelDemoBooking(req.user._id, req.params.id);
    res.redirect(303, `/reservations/${req.params.id}`);
  });
  return router;
}

module.exports = { bookingsRouter };
