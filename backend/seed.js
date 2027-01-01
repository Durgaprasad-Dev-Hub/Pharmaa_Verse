const bcrypt = require('bcryptjs');
const database = require('./models/database');

const products = [
  ['med-001', 'Paraclear 500', 'Paracetamol 500 mg', 'Pain relief', 'Tablet', false, 4200, 48],
  ['med-002', 'Cetriwell 10', 'Cetirizine 10 mg', 'Allergy', 'Tablet', false, 5600, 7],
  ['med-003', 'D3 Balance', 'Cholecalciferol 1,000 IU', 'Vitamins', 'Capsule', false, 14500, 33],
  ['med-004', 'Pantocare 40', 'Pantoprazole 40 mg', 'Digestive care', 'Tablet', true, 11000, 31],
  ['med-005', 'Rehydra ORS', 'Oral rehydration salts', 'Digestive care', 'Sachet', false, 2800, 64],
  ['med-006', 'Amoxicare 500', 'Amoxicillin 500 mg', 'Anti-infectives', 'Capsule', true, 18500, 22],
  ['med-007', 'Saline Mist', 'Sodium chloride nasal spray', 'Respiratory', 'Spray', false, 9800, 0],
  ['med-008', 'Iron Complete', 'Ferrous ascorbate and folic acid', 'Vitamins', 'Tablet', false, 13200, 14],
  ['med-009', 'Cough Calm', 'Dextromethorphan syrup', 'Respiratory', 'Syrup', false, 12200, 19],
  ['med-010', 'IbuCare 200', 'Ibuprofen 200 mg', 'Pain relief', 'Tablet', false, 6000, 5],
  ['med-011', 'Lora Relief', 'Loratadine 10 mg', 'Allergy', 'Tablet', false, 7200, 40],
  ['med-012', 'Azicare 250', 'Azithromycin 250 mg', 'Anti-infectives', 'Tablet', true, 16000, 16]
];

async function add(changes, table, row) {
  const existing = await database.get(table, row.id);
  if (!existing) {
    changes.push(database.save(table, row));
  }
}

async function addDemoRecord(changes, table, row, formerEmail) {
  const existing = await database.get(table, row.id);
  if (!existing) {
    changes.push(database.save(table, row));
  } else if (existing.email === formerEmail) {
    existing.email = row.email;
    existing.name = row.name;
    changes.push(database.save(table, existing));
  }
}

async function seed() {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('Set DEMO_PASSWORD to 8 to 72 bytes before seeding.');
  }
  await database.connect();
  const passwordHash = await bcrypt.hash(password, 10);
  await database.write(async function () {
    const changes = [];
    for (const role of ['admin', 'pharmacist', 'customer']) {
      const user = {
        id: 'demo-' + role,
        name: 'Demo ' + role,
        role: role,
        email: role + '@pharmaverse.test',
        passwordHash: passwordHash
      };
      await addDemoRecord(changes, 'users', user, role + '@sunkem.test');
    }
    const supplier = {
      id: 'supplier-demo',
      name: 'Pharma Verse Demo Supply',
      email: 'supply@pharmaverse.test',
      phone: '000-000-0000'
    };
    await addDemoRecord(changes, 'suppliers', supplier, 'supply@sunkem.test');
    for (const product of products) {
      const [id, name, salt, category, form, prescriptionRequired, price, quantity] = product;
      await add(changes, 'medicines', { id, name, salt, category, form, prescriptionRequired, price, lowStock: 10 });
      const date = new Date();
      date.setUTCMonth(date.getUTCMonth() + 14);
      await add(changes, 'batches', {
        id: 'batch-' + id, medicineId: id, supplierId: 'supplier-demo',
        lot: 'DEMO-' + id.slice(-3), expiry: date.toISOString().slice(0, 10), quantity
      });
    }
    return { changes };
  });
  console.log('Demo catalog and customer, pharmacist, and admin accounts are ready.');
}

seed().then(function () {
  process.exit(0);
}).catch(function (error) {
  console.error(error.message);
  process.exit(1);
});
