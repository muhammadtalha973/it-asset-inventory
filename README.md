# IT Asset Inventory System

A full-stack web application for an office IT department to **track computer equipment**, **assign devices to employees**, **record repairs**, view a **dashboard**, and **import/export data with Excel**.

Built with **React**, **Node.js/Express** and **MongoDB**. It is inspired by my internship at the IT Directorate of Sukkur Electric Power Company (SEPCO), where a lot of equipment data lived in Excel sheets. This project turns that work into one real-world application with a proper database behind it.

> **Live demo:** _add your Netlify/Vercel URL here_ · **API:** _add your Render URL here_

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Screenshots](#screenshots)
- [Database design](#database-design)
- [Project structure](#project-structure)
- [Getting started (local setup)](#getting-started-local-setup)
- [API endpoints](#api-endpoints)
- [Main MongoDB queries explained](#main-mongodb-queries-explained)
- [Excel import and export](#excel-import-and-export)
- [Testing](#testing)
- [Deployment](#deployment)
- [What I learned](#what-i-learned)
- [Possible improvements](#possible-improvements)

---

## Features

**Dashboard**
- Greeting banner with quick actions (add asset, import from Excel)
- Stat cards: total assets, Working, Under Repair, Retired, and warranties expiring in the next 30 days
- Bar chart of assets by category and a donut chart by status
- Recent repairs (open repairs first) and a "warranty expiring soon" list

**Assets**
- Searchable, filterable (category, status, department) and paginated table with status badges
- Add, edit and delete (with confirmation)
- Assign and unassign devices. Assignment is a single **atomic** database update that only succeeds for `Working` assets
- **Export to Excel** (exports the whole filtered list, not only the visible page)
- **Import from Excel**: upload `.xlsx`, preview the rows, save, then see exactly which rows failed and why (and download them)

**Asset details**
- Header with key numbers (price, repair spend, warranty countdown, age), full details and the assigned employee
- Repair history shown as a timeline, with the total repair cost
- "Add repair" form. A repair without a date is "open", and the asset is marked *Under Repair* automatically

**Employees**
- Add, edit and delete employees. Click an employee to see their assigned devices

**Reports** (each one a tab with an Excel export)
- Summary · Warranty expiring (30/60/90/180/365 days) · Repair cost per asset · Unassigned working assets · Assets by department

**Quality**
- JWT login, protection against **NoSQL injection**, server-side validation, clear error messages and proper HTTP status codes
- Responsive layout (sidebar becomes a drawer on mobile), loading/empty/error states, toast messages
- Jest + Supertest API tests against a real in-memory MongoDB

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19 (Vite), React Router, Tailwind CSS 4, Axios, Recharts, SheetJS (`xlsx`) |
| Backend | Node.js 20+, Express 5, Mongoose 9, `jsonwebtoken`, `dotenv`, `cors` |
| Database | MongoDB 8 (local install, Docker, or the built-in dev database) / MongoDB Atlas (cloud) |
| Testing | Jest, Supertest, `mongodb-memory-server` |
| Hosting | Netlify or Vercel (frontend), Render (API), MongoDB Atlas free M0 cluster (database) |

---

## Screenshots

**Dashboard**

![Dashboard](docs/screenshots/dashboard.png)

| Assets | Asset details |
|---|---|
| ![Assets](docs/screenshots/assets.png) | ![Asset details](docs/screenshots/asset-details.png) |

| Employees | Reports |
|---|---|
| ![Employees](docs/screenshots/employees.png) | ![Reports](docs/screenshots/reports.png) |

| Login |
|---|
| ![Login](docs/screenshots/login.png) |

---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Assets](docs/screenshots/assets.png) |

| Excel import | Asset details | Reports |
|---|---|---|
| ![Import](docs/screenshots/import.png) | ![Details](docs/screenshots/asset-details.png) | ![Reports](docs/screenshots/reports.png) |

---

## Database design

Three **collections** (MongoDB's version of tables). Each one has a Mongoose model in [`backend/models/`](backend/models/) that defines its fields, rules and indexes.

```mermaid
erDiagram
    EMPLOYEES ||--o{ ASSETS : "is assigned"
    ASSETS ||--o{ MAINTENANCELOGS : "has repairs"

    EMPLOYEES {
        ObjectId _id PK
        String name "required"
        String department
        String email UK "unique when present"
        Date created_at
        Date updated_at
    }
    ASSETS {
        ObjectId _id PK
        String asset_tag UK "required, e.g. IT-LAP-001"
        String category "enum: Laptop, Desktop, Printer, UPS, Router, Other"
        String brand_model
        String serial_no UK "unique when present"
        Date purchase_date
        Number purchase_price "min 0"
        Date warranty_end
        String status "enum: Working (default), Under Repair, Retired"
        ObjectId assigned_to FK "employee _id or null"
        String notes
        Date created_at
    }
    MAINTENANCELOGS {
        ObjectId _id PK
        ObjectId asset_id FK "required"
        String issue "required"
        Date repair_date "null = open repair"
        Number cost "min 0"
        String technician
    }
```

**Relationships**
- One employee can have **many** assets. An asset has **zero or one** employee: `assigned_to` holds the employee's `_id`, or `null`.
- One asset can have **many** maintenance records: each record stores its asset's `_id` in `asset_id`.

**Why references and not embedding?** In MongoDB you can put related data *inside* a document (embedding). Here the data is shared and grows: an asset moves between employees, and the repair history keeps growing. Separate collections linked by `_id` (references) keep each document small and make the reports simple.

**Rules a SQL database gives you for free, and how this app enforces them**

| Rule | Where it lives |
|---|---|
| Required fields, allowed values (enum), minimum price | Mongoose schema validation (+ server-side validation in [`validate.js`](backend/utils/validate.js)) |
| Unique asset tag, serial number, email | **Unique indexes**. `serial_no` and `email` use a *partial* index, so many documents may leave them empty |
| Deleting an employee unassigns their devices | `Asset.updateMany({ assigned_to: id }, { assigned_to: null })` in the employee controller |
| Deleting an asset deletes its repair history | `MaintenanceLog.deleteMany({ asset_id: id })` in the asset controller |
| Only `Working` assets can be assigned | An atomic `findOneAndUpdate` with a status condition (see query 6 below) |
| An open repair marks the asset `Under Repair` | A Mongoose **post-save hook** on the maintenance model (see query 7) |
| Fast filters | Indexes on `status`, `category`, `assigned_to`, `warranty_end`, `asset_id` |

---

## Project structure

```
Project1/
├── database/
│   └── sample-import.xlsx    # example Excel file for the import feature
├── backend/
│   ├── server.js             # starts the server (loads .env, connects to MongoDB)
│   ├── app.js                # Express app: middleware + routes (used by tests)
│   ├── db.js                 # connect / disconnect / ping
│   ├── models/               # Mongoose models: Asset, Employee, MaintenanceLog
│   ├── routes/               # URL -> controller mapping
│   ├── controllers/          # request handling + MongoDB queries
│   ├── middleware/           # auth.js (JWT), errorHandler.js
│   ├── utils/                # validation, MongoDB error translation, JSON formatting
│   ├── scripts/
│   │   ├── seed.js           # loads the sample data (npm run db:seed)
│   │   ├── seed-data.js      # 10 employees, 30 assets, 15 repairs
│   │   └── dev-local.js      # runs the API with a built-in MongoDB (npm run dev:local)
│   ├── tests/                # Jest + Supertest
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/client.js     # Axios instance (base URL, JWT, 401 handling)
│   │   ├── context/          # AuthContext, ToastContext
│   │   ├── components/       # Layout, Modal, UI kit, forms, Import dialog...
│   │   ├── pages/            # Login, Dashboard, Assets, AssetDetails, Employees, Reports
│   │   └── utils/            # excel.js (SheetJS), format.js, constants.js
│   ├── scripts/create-sample-import.js
│   └── .env.example
├── DEPLOYMENT.md
└── README.md
```

---

## Getting started (local setup)

### Prerequisites
- [Node.js 20+](https://nodejs.org/)
- Git
- A MongoDB database. Pick **one** option in step 1.

### 1. Choose a database

#### Option A: no install at all (fastest)

The backend can start its own MongoDB for you. Skip to step 2 and run `npm run dev:local` instead of `npm run dev`.

- The first run downloads the MongoDB server once (about 800 MB, so it can take a while) into your user cache folder.
- Data is saved in `backend/.local-db/`, so it survives restarts. Delete that folder to start fresh.
- If `ADMIN_USERNAME` / `ADMIN_PASSWORD` are missing, it logs you in with **admin / admin123**.

#### Option B: MongoDB Atlas (free cloud database)

1. Create a free account at [mongodb.com/atlas](https://www.mongodb.com/atlas) and create a free **M0** cluster.
2. **Database Access** → add a user (e.g. `itadmin`) with a password.
3. **Network Access** → add your current IP address.
4. **Connect** → **Drivers** → copy the connection string. Put your password in it and add the database name `it_inventory` before the `?`:
   ```
   mongodb+srv://itadmin:<password>@cluster0.xxxxx.mongodb.net/it_inventory?retryWrites=true&w=majority
   ```

The same cluster is used for deployment later ([DEPLOYMENT.md](DEPLOYMENT.md)).

#### Option C: install MongoDB on your computer

- **Windows:** install [MongoDB Community Server](https://www.mongodb.com/try/download/community) (choose "Install MongoD as a Service"). Optionally add [MongoDB Compass](https://www.mongodb.com/products/tools/compass), a free GUI to look at your data.
- **Docker:** `docker run -d --name mongo -p 27017:27017 -v mongo-data:/data/db mongo:8`

Your connection string is `mongodb://127.0.0.1:27017/it_inventory`.

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
```

Edit `backend/.env`:

```ini
MONGODB_URI=mongodb://127.0.0.1:27017/it_inventory   # or your Atlas string
ADMIN_USERNAME=admin
ADMIN_PASSWORD=choose_a_password
JWT_SECRET=<paste the output of the command below>
```

Generate a strong JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Load the sample data (10 employees, 30 assets, 15 repairs). **Warning:** it deletes the existing data first.

```bash
npm run db:seed
```

Start the API:

```bash
npm run dev          # http://localhost:5000/api/health should say {"status":"ok","database":"up"}
# or, with Option A:
npm run dev:local    # starts a built-in MongoDB, seeds it on the first run
```

You do **not** need to create collections or indexes by hand. MongoDB creates a collection on the first insert, and the seed script builds the indexes from the models.

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env          # contains VITE_API_BASE_URL=http://localhost:5000/api
npm run dev                   # open http://localhost:5173
```

Log in with the `ADMIN_USERNAME` / `ADMIN_PASSWORD` from `backend/.env`.

### Troubleshooting

| Problem | Fix |
|---|---|
| `MongooseServerSelectionError: connect ECONNREFUSED 127.0.0.1:27017` | MongoDB is not running. Start the Windows service (`net start MongoDB`) or the Docker container, or use `npm run dev:local` |
| Atlas: `bad auth : authentication failed` | Wrong user or password in `MONGODB_URI`. Special characters in the password (`@ : / ?`) must be URL-encoded |
| Atlas: timeout / `could not connect to any servers` | Your IP is not in Atlas **Network Access** |
| Atlas: `querySrv ECONNREFUSED _mongodb._tcp...` | Node's DNS server refuses the lookup a `mongodb+srv://` address needs. Add `DNS_SERVERS=8.8.8.8,1.1.1.1` to `backend/.env` |
| Health check says `"database":"down"` | Check `MONGODB_URI`, then restart the API |
| Browser shows "Cannot reach the server" | The backend is not running, or `VITE_API_BASE_URL` is wrong. Restart `npm run dev` after changing `.env` |
| CORS error in the browser console | Add the frontend URL to `CORS_ORIGIN` in `backend/.env` |

---

## API endpoints

All responses are JSON. Every route except `/api/health` and `/api/auth/login` needs the header `Authorization: Bearer <token>`. Ids are MongoDB ObjectIds (24 hex characters, e.g. `665f1c2a9b3e4d0012ab34cd`).

Errors always look like `{ "error": "message", "details": ["..."] }` with a matching status code: **400** invalid input or id, **401** not logged in, **404** not found, **409** conflict (duplicate tag, asset not Working), **503** database unreachable, **500** server error.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | API and database status (public) |
| POST | `/api/auth/login` | `{ username, password }` → `{ token, user }` (public) |
| GET | `/api/assets` | List assets. Query: `search`, `category`, `status`, `department` (or `Unassigned`), `page`, `pageSize` (max 100), `all=true` (every matching row, for export) |
| GET | `/api/assets/:id` | One asset with its `repairs` array |
| POST | `/api/assets` | Create an asset |
| PUT | `/api/assets/:id` | Update an asset (setting `Retired` also unassigns it) |
| DELETE | `/api/assets/:id` | Delete an asset (and its repair history) |
| PUT | `/api/assets/:id/assign` | `{ emp_id }`: assigns a `Working` asset to an employee |
| PUT | `/api/assets/:id/unassign` | Remove the assignment |
| POST | `/api/assets/import` | `{ rows: [...] }` (max 1000): inserts valid rows, returns `{ inserted, failed: [{ row, asset_tag, errors }] }` |
| GET | `/api/employees` | List employees with `asset_count`. Query: `search`, `department` |
| GET | `/api/employees/:id` | One employee with their `assets` |
| POST | `/api/employees` | Create an employee |
| PUT | `/api/employees/:id` | Update an employee |
| DELETE | `/api/employees/:id` | Delete an employee (their devices become unassigned) |
| GET | `/api/maintenance/:assetId` | Repair history of an asset |
| POST | `/api/maintenance` | `{ asset_id, issue, repair_date?, cost?, technician? }`. No date = open repair |
| GET | `/api/reports/summary` | Counts by status and category, total value, total repair cost, recent repairs |
| GET | `/api/reports/warranty-expiring?days=30` | Warranties ending within N days (1-3650) |
| GET | `/api/reports/repair-costs` | Total repair cost per asset, highest first |
| GET | `/api/reports/unassigned` | Working assets not assigned to anyone |
| GET | `/api/reports/by-department` | Asset count and value per department |

Example:

```bash
curl -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" \
     -d '{"username":"admin","password":"your_password"}'

curl "http://localhost:5000/api/assets?status=Working&category=Laptop&page=1" \
     -H "Authorization: Bearer <token>"
```

---

## Main MongoDB queries explained

Most of the queries are **aggregation pipelines**: a list of steps (stages) that MongoDB runs one after another, like an assembly line. Each stage gets the documents from the stage before it.

| Stage | Does | SQL idea |
|---|---|---|
| `$match` | keeps only matching documents | `WHERE` |
| `$lookup` | brings in documents from another collection | `LEFT JOIN` |
| `$group` | groups documents and calculates totals | `GROUP BY` |
| `$sort`, `$skip`, `$limit` | order and paginate | `ORDER BY`, `OFFSET`, `FETCH` |
| `$project` / `$addFields` | choose or calculate fields | the `SELECT` list |

### 1. NoSQL injection: why every value is cleaned first

SQL injection does not apply to MongoDB, but a similar attack does. A JSON body like `{ "asset_tag": { "$ne": "" } }` sends an **object** instead of text. Put straight into a filter, `{ asset_tag: { $ne: '' } }` would match *every* asset. A repeated query parameter (`?status=a&status=b`) arrives as an array, which is just as unexpected.

So every value from the user goes through `clean()` in [`validate.js`](backend/utils/validate.js), which turns it into plain text, then is checked against the allowed values. Ids are checked with a regex (24 hex characters) before use, and search text is **escaped** before it becomes a regular expression, so a search for `.*` looks for those two characters literally.

### 2. Joining the employee: `$lookup` + `$unwind`

```js
{ $lookup: { from: 'employees', localField: 'assigned_to', foreignField: '_id', as: 'employee' } },
{ $unwind: { path: '$employee', preserveNullAndEmptyArrays: true } },
```

`$lookup` puts the matching employees in an array called `employee`. `$unwind` turns that one-item array into a plain object. `preserveNullAndEmptyArrays: true` keeps assets **without** an employee, exactly like a `LEFT JOIN` (otherwise unassigned devices would disappear).

### 3. Filtering and pagination in one query: `$facet`

```js
Asset.aggregate([
  { $match: { status: 'Working', category: 'Laptop' } },   // asset filters first (uses indexes)
  ...JOIN_EMPLOYEE,
  { $match: { $or: [{ asset_tag: /dell/i }, { 'employee.name': /dell/i }] } }, // needs the employee
  { $facet: {
      total: [{ $count: 'count' }],
      rows:  [{ $sort: { created_at: -1, _id: -1 } }, { $skip: 20 }, { $limit: 10 }],
  } },
]);
```

`$facet` runs two small pipelines on the same filtered documents: one counts them (for "Page 3 of 5"), the other returns only page 3. Filters on the asset itself run **before** the join, so MongoDB can use the indexes and joins fewer documents.

### 4. Dashboard totals: `$group`, `$sum`, `$ifNull`, `$cond`

```js
MaintenanceLog.aggregate([
  { $group: {
      _id: null,                                         // null = one group with ALL documents
      total_repair_cost: { $sum: { $ifNull: ['$cost', 0] } },
      total_repairs: { $sum: 1 },                        // $sum: 1 counts documents
      open_repairs: { $sum: { $cond: [{ $eq: [{ $ifNull: ['$repair_date', null] }, null] }, 1, 0] } },
  } },
]);
```

`$ifNull` replaces a missing cost with 0. `$cond` is an if/else: add 1 for each repair that has no date (still open), otherwise 0.

### 5. Dates: warranties expiring soon

```js
Asset.aggregate([
  { $match: { status: { $ne: 'Retired' }, warranty_end: { $gte: today, $lte: todayPlusDays } } },
  { $addFields: { days_left: { $dateDiff: { startDate: today, endDate: '$warranty_end', unit: 'day' } } } },
  { $sort: { warranty_end: 1 } },
]);
```

Dates are stored as real `Date` values at midnight UTC, and the API sends them back as `'YYYY-MM-DD'` text. That avoids "off by one day" bugs between the server, the database and the browser. `$dateDiff` counts whole days between two dates.

### 6. Assigning safely: one atomic update

```js
const updated = await Asset.findOneAndUpdate(
  { _id: assetId, status: 'Working' },        // condition
  { $set: { assigned_to: empId } }            // change
);
if (!updated) { /* 404 if the asset does not exist, otherwise 409 "Only Working assets can be assigned." */ }
```

The check ("is it Working?") and the change happen in **one** operation inside MongoDB. If two people click "Assign" at the same moment, or someone retires the asset in between, the rule still holds. Reading the asset first and then updating it in a second query could not guarantee that.

### 7. Automatic status change: a post-save hook

```js
maintenanceSchema.post('save', async function (doc) {
  if (doc.repair_date) return;                 // finished repair: nothing to do
  await mongoose.model('Asset').updateOne(
    { _id: doc.asset_id, status: { $ne: 'Retired' } },
    { $set: { status: 'Under Repair' } }
  );
});
```

Mongoose runs this function after every new maintenance record is saved. If the repair has no date (still open), the asset becomes *Under Repair*.

### 8. Repair cost per asset

```js
MaintenanceLog.aggregate([
  { $group: {
      _id: '$asset_id',                                  // one group per asset
      repair_count: { $sum: 1 },
      total_repair_cost: { $sum: { $ifNull: ['$cost', 0] } },
      last_repair_date: { $max: '$repair_date' },
  } },
  { $lookup: { from: 'assets', localField: '_id', foreignField: '_id', as: 'asset' } },
  { $unwind: '$asset' },
  { $sort: { total_repair_cost: -1 } },
]);
```

Comparing `total_repair_cost` with `purchase_price` helps decide when to replace a device instead of repairing it.

### 9. Assets per department (including "Unassigned")

```js
{ $group: {
    _id: { $cond: [{ $eq: [{ $ifNull: ['$assigned_to', null] }, null] },
                   'Unassigned',
                   { $ifNull: ['$employee.department', 'No department'] }] },
    asset_count: { $sum: 1 },
    total_value: { $sum: { $ifNull: ['$purchase_price', 0] } },
    employees: { $addToSet: '$assigned_to' },          // unique employee ids
} }
```

`$addToSet` collects each employee id only once, so its size is the number of *different* employees holding devices in that department (like `COUNT(DISTINCT ...)` in SQL).

### 10. Duplicate values: unique indexes and error 11000

```js
assetSchema.index({ serial_no: 1 }, { unique: true, partialFilterExpression: { serial_no: { $type: 'string' } } });
```

When an insert breaks a unique index, MongoDB returns error code **11000**. [`mongoErrors.js`](backend/utils/mongoErrors.js) turns it into **HTTP 409** with a readable message such as "An asset with this asset tag already exists." The *partial* filter means the rule only applies to documents that actually have a serial number.

---

## Excel import and export

**Export:** every table (assets, employees, each report) has an "Export to Excel" button. Files are created in the browser with SheetJS.

**Import:** on the Assets page click **Import**, choose an `.xlsx` file, check the preview, then click **Import**.

| Column | Required | Notes |
|---|---|---|
| `asset_tag` | yes | Letters, numbers and dashes, unique (e.g. `IT-LAP-101`) |
| `category` | yes | Laptop, Desktop, Printer, UPS, Router, Other (any letter case) |
| `brand_model`, `serial_no`, `notes` | no | `serial_no` must be unique |
| `purchase_date`, `warranty_end` | no | Real Excel dates, `YYYY-MM-DD`, or `DD/MM/YYYY` |
| `purchase_price` | no | Number, e.g. `185000` |
| `status` | no | Working (default), Under Repair, Retired |
| `assigned_to_email` | no | Must match an existing employee's email; asset must be Working |

Try it with [`database/sample-import.xlsx`](database/sample-import.xlsx): 8 rows import, and 2 rows fail **on purpose** (an invalid category and a duplicate tag), so you can see the failed-rows report. Regenerate it with `cd frontend && npm run sample:xlsx`, or download an empty template from the Import dialog.

Valid rows are inserted even if others fail. Failed rows are listed with their Excel row number and reason, and can be downloaded, fixed and imported again.

---

## Testing

```bash
cd backend
npm test
```

The tests (Jest + Supertest) call the real Express routes and run against a **real MongoDB**. Each test starts from freshly seeded data, so tests cannot affect each other.

- By default `mongodb-memory-server` starts a temporary MongoDB in memory (the first run downloads the MongoDB binary once).
- Or set `TEST_MONGODB_URI` in `backend/.env` to a **separate** database, e.g. `it_inventory_test` on your Atlas cluster. The name must end with `_test`, because the tests delete its data.

They cover:
- authentication (missing/invalid token, login)
- listing with pagination, filters, search (including the employee name) and regex escaping
- validation errors (400), invalid ids (400), not found (404)
- **NoSQL injection** attempts (an object like `{ "$gt": "" }` in the body, an array in the query string)
- duplicates → 409, assigning a non-Working asset → 409
- the open-repair hook, cascade deletes, unassign on Retired / employee delete
- Excel import with a mix of valid and invalid rows
- every report, checked against the known seed data

---

## Deployment

Free hosting: **frontend on Netlify (or Vercel)**, **API on Render**, **database on MongoDB Atlas (free M0 cluster)**.

Step-by-step guide: **[DEPLOYMENT.md](DEPLOYMENT.md)**

---

## What I learned

> _Personalise this section: it is the part interviewers read most closely._

- **Document databases:** collections and documents, ObjectIds, and when to *reference* related data instead of *embedding* it.
- **Aggregation pipelines:** `$match`, `$lookup`, `$group`, `$facet`, `$dateDiff` and friends, and how they map to SQL ideas like `JOIN` and `GROUP BY`.
- **Data rules without a SQL database:** schema validation with Mongoose, unique and partial indexes, and doing "cascade" deletes myself in code.
- **Safe updates:** a conditional `findOneAndUpdate` makes "check, then change" one atomic step, so two users cannot break a rule at the same moment.
- **Security:** NoSQL injection is real; every user value is cleaned, validated and escaped before it reaches a query.
- **Excel as a data source:** at SEPCO a lot of data lived in spreadsheets. Here I built a safe import path: parse in the browser, validate on the server, insert the good rows and report the bad ones with exact row numbers.
- **Full-stack structure:** JWT authentication, middleware, a central error handler, environment variables for secrets, and API tests against a real in-memory database.
- **Deployment:** connecting a cloud-hosted Node.js API to MongoDB Atlas.

---

## Possible improvements

- Multiple users with roles (admin / viewer) stored in a `users` collection with hashed passwords (bcrypt)
- Store the JWT in an httpOnly cookie instead of `localStorage`, and add rate limiting on login
- Audit log collection (who changed what, and when)
- Close an open repair from the UI by setting its `repair_date` (a `PUT /api/maintenance/:id` endpoint)
- Use MongoDB transactions for multi-step changes (needs a replica set, which Atlas provides)
- QR-code labels for asset tags
- Assignment history (who had a device before)

---

## License

MIT. Free to use for learning.
