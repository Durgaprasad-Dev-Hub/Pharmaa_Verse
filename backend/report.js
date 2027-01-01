const path = require('node:path');
const database = require('./models/database');
const { dataFolder } = require('./config/settings');
const { writeReport } = require('./services/lowStock');

async function main() {
  await database.connect();
  const report = await writeReport();
  const reportPath = path.join(dataFolder, 'reports', report.name);
  console.log(reportPath + ' (' + report.rows.length + ' medicines)');
}

main().then(function () {
  process.exit(0);
}).catch(function (error) {
  console.error(error.message);
  process.exit(1);
});
