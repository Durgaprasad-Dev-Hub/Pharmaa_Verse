const path = require('node:path');

const settings = {
  port: Number(process.env.PORT || 3000),
  mode: process.env.DB_MODE || 'dual',
  mongoUrl: process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/pharma_verse',
  sqliteFile: path.resolve(process.env.SQLITE_FILE || './data/pharmacy.sqlite'),
  jwtSecret: process.env.JWT_SECRET,
  dataFolder: path.resolve('./data')
};

module.exports = settings;
