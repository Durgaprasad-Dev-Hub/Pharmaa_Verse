const database = require('./models/database');
const { writeReport } = require('./services/lowStock');

async function main() {
  await database.connect();
  const report = await writeReport();
  console.log('data/reports/' + report.name + ' (' + report.rows.length + ' medicines)');
}

main().then(function () {
  process.exit(0);
}).catch(function (error) {
  console.error(error.message);
  process.exit(1);
});
