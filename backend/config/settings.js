const path = require('node:path');
const dataFolder = path.resolve(process.env.DATA_DIR || './data');

const settings = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '127.0.0.1',
  mode: process.env.DB_MODE || 'dual',
  mongoUrl: process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/pharma_verse',
  sqliteFile: path.resolve(process.env.SQLITE_FILE || path.join(dataFolder, 'pharmacy.sqlite')),
  jwtSecret: process.env.JWT_SECRET,
  dataFolder: dataFolder
};

module.exports = settings;
