const database = require('../models/database');
const { text, integer, choice, problem } = require('../utils/validation');

const categories = ['Pain relief', 'Allergy', 'Digestive care', 'Vitamins', 'Respiratory', 'Anti-infectives'];
const forms = ['Tablet', 'Capsule', 'Syrup', 'Sachet', 'Spray'];

function readChoice(value, choices, label) {
  if (value === undefined || value === '') {
    return undefined;
  }
  const input = text(value, label).toLowerCase();
  for (const option of choices) {
    if (option.toLowerCase() === input) {
      return option;
    }
  }
  throw problem(400, 'Invalid ' + label + '.');
}

function readNumber(value, label, min, max) {
  const input = text(value, label, 12);
  if (!/^\d+$/.test(input)) {
    throw problem(400, label + ' must be a whole number.');
  }
  return integer(Number(input), label, min, max);
}

function listMedicines(query) {
  const options = {
    search: '',
    category: readChoice(query.category, categories, 'category'),
    form: readChoice(query.form, forms, 'dosage form'),
    availability: readChoice(query.availability, ['in', 'out', 'low'], 'availability'),
    sort: readChoice(query.sort, ['name', 'price', 'expiry'], 'sort'),
    direction: readChoice(query.direction, ['asc', 'desc'], 'direction'),
    page: 1,
    limit: 9
  };
  if (!options.sort) options.sort = 'name';
  if (!options.direction) options.direction = 'asc';
  if (query.search) options.search = text(query.search, 'Search', 80);
  if (query.page !== undefined) options.page = readNumber(query.page, 'Page', 1, 100000);
  if (query.limit !== undefined) options.limit = readNumber(query.limit, 'Limit', 1, 100);
  if (query.rx !== undefined) {
    const prescriptionFilter = choice(query.rx, 'Prescription filter', ['true', 'false']);
    options.rx = prescriptionFilter === 'true';
  }
  if (query.maxPrice !== undefined) {
    options.maxPrice = readNumber(query.maxPrice, 'Maximum price', 1, 10000000);
  }
  return database.catalog(options);
}

module.exports = { categories, forms, listMedicines };
