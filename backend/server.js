const express = require('express');
const path = require('node:path');
const settings = require('./config/settings');
const database = require('./models/database');
const api = require('./routes');
const { errorHandler, requestLogger } = require('./middleware/errors');
const lowStock = require('./services/lowStock');

const app = express();
app.disable('x-powered-by');
app.use(requestLogger);
app.use(express.json({ limit: '3mb' }));

app.use('/api', api);
const webFolder = path.join(__dirname, '../frontend/dist');
app.use(express.static(webFolder));
app.get(['/login', '/register'], function (req, res) {
  res.sendFile(path.join(webFolder, 'index.html'));
});
app.use(errorHandler);

async function start() {
  if (!settings.jwtSecret || settings.jwtSecret.length < 32) throw new Error('Set a JWT_SECRET of at least 32 characters in backend/.env.');
  await database.connect();
  lowStock.schedule();
  app.listen(settings.port, settings.host, function () {
    console.log('Pharma Verse listening on ' + settings.host + ':' + settings.port + ' (' + settings.mode + ')');
  });
}

start().catch(function (error) {
  console.error(error.message);
  process.exit(1);
});
