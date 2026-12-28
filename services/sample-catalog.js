const { data } = require('../init/data');

const types = [
  'Cabin', 'Apartment', 'Cabin', 'Villa', 'Unique stay', 'Resort', 'Cabin',
  'Apartment', 'Cabin', 'Unique stay', 'Guesthouse', 'Resort', 'Cabin',
  'Guesthouse', 'Cabin', 'Cabin', 'Apartment', 'Villa', 'Unique stay',
  'Villa', 'Villa', 'Unique stay', 'Guesthouse', 'Apartment', 'Cabin',
  'Villa', 'Cabin', 'Villa',
];

const identity = ({ title, location, country }) => JSON.stringify([title, location, country]);
const samples = data.map((listing, index) => ({
  listing,
  category: types[index],
  key: `sample-v1-${index + 1}`,
  url: `/images/stays/stay-${String(index + 1).padStart(2, '0')}.webp`,
}));
const byIdentity = new Map(samples.map((sample) => [identity(sample.listing), sample]));

function sampleFor(stay) {
  if (stay.owner) return undefined;
  const sample = byIdentity.get(identity(stay));
  if (sample && (stay.seedKey === sample.key || stay.image?.url === sample.listing.image.url)) return sample;
  return undefined;
}

module.exports = { samples, sampleFor };
