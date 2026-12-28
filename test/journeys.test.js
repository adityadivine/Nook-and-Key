const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const mongoose = require('mongoose');
const { createApp } = require('../app');
const { readConfig } = require('../config');
const { User, Session } = require('../models/account');
const Listing = require('../models/listing');

const uri = process.env.TEST_MONGODB_URI;

test('database-backed registration, session revocation, publication and search', { skip: !uri }, async () => {
  const dbName = `wanderlust_test_${randomUUID().replaceAll('-', '')}`;
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
  let server;
  try {
    await Promise.all([User.init(), Session.init(), Listing.init()]);
    const config = readConfig({});
    server = createApp(config).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const get = (route, cookie = '') => fetch(base + route, { headers: { cookie }, redirect: 'manual' });
    const post = (route, values, cookie = '', origin = config.origin) => fetch(base + route, {
      method: 'POST', headers: { origin, cookie }, body: new URLSearchParams(values), redirect: 'manual',
    });
    const login = (index) => ({
      name: `Test Traveler ${index}`, email: `test${index}@example.com`, password: 'fixture password 123',
    });
    const csrf = async (cookie) => {
      const response = await get('/account', cookie);
      assert.equal(response.status, 200);
      return (await response.text()).match(/name="_csrf" value="([a-f0-9]{64})"/)?.[1];
    };
    const cookieFrom = (response) => {
      assert.equal(response.status, 303);
      const header = response.headers.get('set-cookie');
      assert.match(header, /HttpOnly/);
      return header.split(';')[0];
    };

    assert.equal((await get('/healthz')).status, 200);
    assert.equal((await get('/readyz')).status, 200);
    assert.match(await (await get('/')).text(), /Somewhere/);
    assert.equal((await get('/listings/not-an-id')).status, 404);
    assert.equal((await post('/register', login(0), '', 'https://other.example')).status, 403);
    assert.equal((await post('/listings', {})).status, 303);

    const host = cookieFrom(await post('/register', login(1)));
    assert.equal((await post('/account/host', {}, host)).status, 403);
    const hostToken = await csrf(host);
    assert.equal((await post('/account/host', { _csrf: hostToken }, host)).status, 303);
    const otherHost = cookieFrom(await post('/register', login(2)));
    const otherToken = await csrf(otherHost);
    assert.equal((await post('/account/host', { _csrf: otherToken }, otherHost)).status, 303);
    const values = { _csrf: hostToken, title: 'Lakeside Cabin', description: '<details>escaped</details>',
      location: 'Terni', country: 'Italy', category: 'Cabin', price: '2300.17', guests: '3', bedrooms: '1',
      amenity: 'WiFi', status: 'published' };
    const created = await post('/listings', values, host);
    assert.equal(created.status, 303);
    const location = created.headers.get('location');
    assert.equal((await get(location)).status, 404);
    assert.equal((await get(location, otherHost)).status, 404);
    assert.equal((await post(`${location}/publish`, { _csrf: otherToken }, otherHost)).status, 404);
    assert.match(await (await get(location, host)).text(), /&lt;details&gt;escaped&lt;\/details&gt;/);
    assert.equal((await post(`${location}/publish`, { _csrf: hostToken }, host)).status, 303);
    const search = await get('/listings?q=Italy&guests=3&min=2000&sort=lowest');
    assert.equal(search.status, 200);
    assert.match(await search.text(), /Lakeside Cabin/);
    assert.equal((await post(`${location}/edit`, { ...values, _csrf: otherToken }, otherHost)).status, 404);
    assert.equal((await post(`${location}/edit`, { ...values, title: 'Lakeside Retreat' }, host)).status, 303);
    assert.match(await (await get(location)).text(), /Lakeside Retreat/);
    assert.equal((await post(`${location}/archive`, { _csrf: hostToken }, host)).status, 303);
    assert.equal((await get(location)).status, 404);

    const secondDevice = cookieFrom(await post('/login', login(1)));
    assert.equal((await get('/account', secondDevice)).status, 200);
    assert.equal((await post('/logout-all', { _csrf: hostToken }, host)).status, 303);
    assert.equal((await get('/account', host)).status, 303);
    assert.equal((await get('/account', secondDevice)).status, 303);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
