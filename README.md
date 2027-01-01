# Pharma Verse

AIML 2B · LG 10 · **Pharmacy Stock and Prescription Orders**

The React catalog and staff workspace use one Express API. The API records supplier batches, reviews prescription uploads, allocates stock by the earliest available expiry, and writes daily low-stock CSV reports.

## Run locally

Install Node.js 24 or newer and start MongoDB Community Server on port 27017. SQLite uses Node's built-in `node:sqlite` module. The frontend uses plain CSS and React with Vite.

```powershell
cd backend
npm.cmd ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Put the generated value in `JWT_SECRET` in `backend/.env`. Set `DEMO_PASSWORD` to a local demo password with at least eight characters. Then run:

```powershell
npm.cmd run seed
cd ../frontend
npm.cmd ci
npm.cmd run build
cd ../backend
npm.cmd start
```

Open [the local app](http://127.0.0.1:3000/). During frontend development, keep the backend running and run `npm.cmd run dev` from `frontend`. Vite proxies `/api` to port 3000. On macOS or Linux, use `npm` in place of `npm.cmd` and `cp .env.example .env` to copy the config.

| Demo account | Role |
| --- | --- |
| `customer@pharmaverse.test` | Shop, upload a sample prescription, and place or cancel an order |
| `pharmacist@pharmaverse.test` | Review prescriptions, manage inventory and fulfill orders |
| `admin@pharmaverse.test` | Staff permissions plus deletion of eligible records |

All three demo accounts use the value of `DEMO_PASSWORD` at the time they are seeded. To update the demo email addresses in an existing installation, keep your current database settings and rerun `npm.cmd run seed`. Register in the app to create another customer. Use fictional prescription files and orders in the course demo.

Open `/login` and enter the account's email and password, then select its role. Open `/register` to create a customer account with a full name, email, and password. The login API checks the selected role against the stored account after confirming the password.

## Configuration

| Variable | Value |
| --- | --- |
| `PORT` | `3000` by default |
| `HOST` | `127.0.0.1` locally. Set `0.0.0.0` on Render |
| `DB_MODE` | `dual` by default. Use `sqlite` or `mongo` for the individual database demos |
| `MONGO_URL` | `mongodb://127.0.0.1:27017/pharma_verse` or a MongoDB Atlas connection string |
| `DATA_DIR` | `./data` by default. Holds SQLite, reports, and error logs |
| `SQLITE_FILE` | Optional override for the SQLite path. Defaults to `pharmacy.sqlite` inside `DATA_DIR` |
| `JWT_SECRET` | Required at server startup, at least 32 characters |
| `DEMO_PASSWORD` | Required only for the demo seed command |

Use a separate SQLite file or MongoDB database for each standalone phase demo. Dual mode assumes the pair of databases starts empty or was previously used together in dual mode.

The local Git tag `v1-sqlite` defaults to SQLite and `v2-mongodb` defaults to MongoDB. The `main` branch defaults to dual mode. An existing `.env` overrides those defaults. Use the matching tagged `.env.example` in a fresh checkout, or set `DB_MODE` for the phase you want to present.

## Deploy on Render

Create one [Node Web Service](https://render.com/docs/web-services) from the GitHub repository's `main` branch. Leave **Root Directory** blank so the build can access both folders.

| Render setting | Value |
| --- | --- |
| Build Command | `npm --prefix backend ci && npm --prefix frontend ci --include=dev && npm --prefix frontend run build` |
| Start Command | `npm --prefix backend start` |
| Health Check Path | `/api/health` |

Set `HOST=0.0.0.0`, a Node version compatible with the project such as `NODE_VERSION=24.24.0`, a fresh `JWT_SECRET` of at least 32 characters, and `MONGO_URL` with your Atlas connection string and database name. Render provides `PORT`. Allow the service's outbound IP ranges in [Atlas](https://render.com/docs/connect-to-mongodb-atlas).

For dual mode, set `DB_MODE=dual`, attach a [persistent disk](https://render.com/docs/disks) at `/var/data` on a paid instance, and set `DATA_DIR=/var/data`. Use a fresh Atlas database for the hosted app. For a free preview with persistent application records, set `DB_MODE=mongo` and use Atlas. Report and log files on a free instance are temporary.

To provision demo accounts and sample stock, set a fresh `DEMO_PASSWORD` and run `npm --prefix backend run seed` once from the running service's shell. For an instance without shell access, start with `npm --prefix backend run seed && npm --prefix backend start` and switch to the normal start command after seeding. Seeding in the running service lets SQLite write to the mounted disk.

Open the service URL for the React catalog. Check `/login`, `/register`, `/api/catalog`, and `/api/health` on the same URL.

## Read the backend

1. Start at `backend/server.js` and follow the API into `routes/index.js`. The route files show each URL, which roles can use it, and which controller handles it.
2. Open the matching file in `controllers/`. Medicines, batches and suppliers each have their own controller. Controllers read requests and send responses.
3. Follow the order controller into `services/orderService.js` to see prescription checks and batch allocation. `services/batchService.js` checks batches from both the forms and CSV deliveries.
4. Open `models/database.js` to see how one write reaches both databases. `models/sqlite.js` contains the SQL queries and `models/mongoModels.js` defines the Mongoose schemas.

The browser makes its API requests from `frontend/src/services/pharmacy.js`.

### How both databases store an order

1. The orders controller checks the customer, prescription and available batches. It calculates prices from the catalog and reserves stock starting with the earliest expiry.
2. SQLite commits the order, its items, the new batch quantities and a pending synchronization entry in one transaction.
3. The same records and IDs are written to MongoDB. Express returns success once MongoDB acknowledges the writes and SQLite clears the pending entry.

Dual mode reads from SQLite. If MongoDB becomes unavailable after SQLite saves a change, the request returns `503` and the pending entry is replayed on startup or before the next write. Retrying an order with the same `requestId` returns that order without allocating stock again. Use a single Express instance for this demo.

### SQLite relationships

```text
medicines ──< batches >── suppliers
    │             │
    ├──< prescriptions >── users
    │          │              │
    │          │              └──< orders
    │          │                      │
    └──< orderItems >─────────────────┘
          │     │
          │     └── optional prescription
          └── one stock batch per order line
```

`GET /api/batches` joins medicines and suppliers. `GET /api/orders/:id` joins order items, medicines and batches. In Mongo mode those endpoints use Mongoose `populate` for the related names and batch codes.

## Team contributions and API ownership

Difficulty is relative to this project. The four assignments cover all 35 API endpoints.

| Assigned owner | Contribution | Difficulty | Endpoints |
| --- | --- | --- | ---: |
| Govindu Abhisai | Suppliers and authentication | 2/5 | 8 |
| Garlapati Sainadh Reddy | Batches, delivery CSV import, and low-stock reports | 3/5 | 8 |
| Guneeth Kalipindi | Orders, stock allocation, and cancellation | 4/5 | 5 |
| Jella Durga Prasad | SQLite–MongoDB synchronization, medicines, catalog, health, and prescriptions | 5/5 | 14 |

All paths below use the `/api` prefix. The table records assigned ownership for the project.

| Assigned owner | Methods and paths | Access |
| --- | --- | --- |
| Govindu Abhisai | `GET /suppliers`, `GET /suppliers/:id`, `POST /suppliers`, `PUT /suppliers/:id`, `DELETE /suppliers/:id`<br>`POST /auth/register`, `POST /auth/login`, `GET /auth/session` | Suppliers are staff-only, with admin-only deletion.<br>Registration and login are public. Session lookup requires sign-in. |
| Garlapati Sainadh Reddy | `GET /batches`, `GET /batches/:id`, `POST /batches`, `PUT /batches/:id`, `DELETE /batches/:id`<br>`POST /batches/import`, `GET /reports/low-stock`, `GET /reports/low-stock.csv` | Staff routes, with admin-only batch deletion. |
| Guneeth Kalipindi | `GET /orders`, `GET /orders/:id`, `POST /orders`, `PUT /orders/:id`, `DELETE /orders/:id` | Customers access their own orders. Staff process orders. Admin deletes cancelled orders. |
| Jella Durga Prasad | `GET /health`, `GET /catalog`, `GET /catalog/:id`<br>`GET /medicines`, `GET /medicines/:id`, `POST /medicines`, `PUT /medicines/:id`, `DELETE /medicines/:id`<br>`GET /prescriptions`, `GET /prescriptions/:id`, `GET /prescriptions/:id/file`, `POST /prescriptions`, `PUT /prescriptions/:id`, `DELETE /prescriptions/:id` | Health and catalog are public.<br>Medicine reads require sign-in. Staff create and update medicines. Admin deletes medicines.<br>Customers access their own prescriptions. Staff review them. Admin can delete eligible records. |

Staff means admin or pharmacist. Send a Bearer token for protected routes. Successful JSON responses contain `success` and `data`. Errors contain `success: false` and `message`. A successful delete returns an empty `204`. Raw file downloads return a file. Prices are stored in paise. Expiry dates use `YYYY-MM-DD`. The catalog counts stock from batches with expiry on or after today's UTC date.

Example protected query:

```text
GET /api/medicines?search=AMOX&category=Anti-infectives&rx=true&sort=expiry&direction=asc&page=1&limit=5
```

Optional catalog parameters include `form`, `availability=in|low|out` and `maxPrice` in paise. Sort values are `name`, `price` and `expiry`.

## Demonstration

1. Sign in as a customer. Filter the catalog and place an over-the-counter order. Open order history, inspect the line items, and cancel it to restore stock.
2. Choose an Rx medicine and upload a fictional PDF, JPG or PNG (up to 2 MB). Sign in as pharmacist, download the sample file and approve it. Sign back in as customer, select that approval in the cart, and place the order.
3. In the pharmacist's Batches section, upload [delivery.csv](samples/delivery.csv). The first two rows create batches. The example also includes an expired batch and an invalid quantity to show row-level rejection.
4. Generate a report in the Low-stock report section or run `npm.cmd run report` from `backend`. Reports are written to `backend/data/reports/`. The running server also writes one at midnight UTC. Errors are logged to `backend/data/errors.log`.
5. Open `/api/health` to see both connections, then compare a newly created record's ID in `backend/data/pharmacy.sqlite` and the database named in `MONGO_URL`.

Import [the Postman collection](postman/Pharma-Verse.postman_collection.json), set its local `demoPassword` variable, and run the folders in order against a seeded demo database. The collection creates its own records for write tests and includes success and failure cases. Review the sample CSV separately for the guided demo.
