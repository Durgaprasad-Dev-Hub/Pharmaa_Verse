function problem(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function text(value, name, max = 120) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw problem(400, name + ' is required and must be at most ' + max + ' characters.');
  }
  return value.trim();
}

function email(value) {
  const address = text(value, 'Email', 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw problem(400, 'Enter a valid email address.');
  return address;
}

function integer(value, name, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw problem(400, name + ' must be a whole number between ' + min + ' and ' + max + '.');
  }
  return value;
}

function choice(value, name, choices) {
  if (!choices.includes(value)) throw problem(400, name + ' must be one of: ' + choices.join(', ') + '.');
  return value;
}

function object(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw problem(400, 'Send a JSON object.');
  return value;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function expiry(value) {
  const date = text(value, 'Expiry', 10);
  const parsed = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw problem(400, 'Expiry must be a valid date in YYYY-MM-DD format.');
  }
  if (date < today()) throw problem(400, 'The batch has already expired.');
  return date;
}

module.exports = { problem, text, email, integer, choice, object, today, expiry };
