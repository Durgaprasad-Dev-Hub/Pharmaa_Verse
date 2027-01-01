const fs = require('node:fs/promises');
const path = require('node:path');
const { dataFolder } = require('../config/settings');

function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', function () {
    console.log(req.method, req.baseUrl + req.path, res.statusCode, Date.now() - start + 'ms');
  });
  next();
}

async function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error.status || 500;
  let message = error.message;
  if (error.code === 11000 || /UNIQUE constraint failed/.test(message)) {
    status = 409;
    message = 'A record with these details already exists.';
  }
  if (/FOREIGN KEY constraint failed/.test(message)) {
    status = 409;
    message = 'This record is linked to another resource.';
  }
  if (error.type === 'entity.parse.failed') message = 'The JSON body is invalid.';
  if (error.type === 'entity.too.large') message = 'The request is too large.';
  if (status === 500) message = 'A server error occurred.';
  try {
    await fs.mkdir(dataFolder, { recursive: true });
    await fs.appendFile(path.join(dataFolder, 'errors.log'),
      new Date().toISOString() + ' ' + req.method + ' ' + req.path + ' ' + status + ' ' + message + '\n');
  } catch (fileError) {
    console.error('Could not write the error log:', fileError.message);
  }
  if (status === 500) console.error(error);
  res.status(status).json({ success: false, message });
}

module.exports = { requestLogger, errorHandler };
