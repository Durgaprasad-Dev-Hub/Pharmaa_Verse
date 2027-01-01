PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  passwordHash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'pharmacist', 'customer'))
);

CREATE TABLE IF NOT EXISTS medicines (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  salt TEXT NOT NULL,
  category TEXT NOT NULL,
  form TEXT NOT NULL,
  prescriptionRequired INTEGER NOT NULL CHECK (prescriptionRequired IN (0, 1)),
  price INTEGER NOT NULL CHECK (price > 0),
  lowStock INTEGER NOT NULL CHECK (lowStock >= 0)
);

CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS batches (
  id TEXT PRIMARY KEY NOT NULL,
  medicineId TEXT NOT NULL REFERENCES medicines(id),
  supplierId TEXT NOT NULL REFERENCES suppliers(id),
  lot TEXT NOT NULL,
  expiry TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 0),
  UNIQUE (medicineId, lot)
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL REFERENCES users(id),
  medicineId TEXT NOT NULL REFERENCES medicines(id),
  fileName TEXT NOT NULL,
  fileType TEXT NOT NULL CHECK (fileType IN ('image/jpeg', 'image/png', 'application/pdf')),
  fileData TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('placed', 'fulfilled', 'cancelled')),
  total INTEGER NOT NULL CHECK (total > 0),
  note TEXT NOT NULL,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orderItems (
  id TEXT PRIMARY KEY NOT NULL,
  orderId TEXT NOT NULL REFERENCES orders(id),
  medicineId TEXT NOT NULL REFERENCES medicines(id),
  batchId TEXT NOT NULL REFERENCES batches(id),
  prescriptionId TEXT REFERENCES prescriptions(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price INTEGER NOT NULL CHECK (price > 0)
);

CREATE INDEX IF NOT EXISTS batch_medicine_expiry ON batches(medicineId, expiry);
CREATE INDEX IF NOT EXISTS orders_customer ON orders(userId);
CREATE INDEX IF NOT EXISTS prescriptions_customer ON prescriptions(userId);
CREATE INDEX IF NOT EXISTS items_order ON orderItems(orderId);

CREATE TABLE IF NOT EXISTS pendingSync (
  id INTEGER PRIMARY KEY,
  changes TEXT NOT NULL
);
