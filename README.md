# StockPilot

A full-stack MERN **Inventory Management System** built for small businesses, retailers, and warehouse operators to manage product catalogs, track real-time stock movements, oversee suppliers, process purchase orders and customer sales, and analyze operational performance through live database-backed analytics and CSV reports.

---

## 1. Project Overview

StockPilot replaces error-prone spreadsheets with an auditable, transaction-safe inventory operations platform. Every stock mutation—whether from a vendor purchase, a customer sale, a manual stock-in/stock-out, a cycle-count adjustment, or an inter-zone warehouse transfer—writes an immutable `InventoryTransaction` audit record alongside atomic stock quantity updates in MongoDB.

---

## 2. Problem Statement

Growing retail and warehouse teams commonly struggle with:
- **Desynchronized stock counts** between purchasing, sales, and physical shelves.
- **Overselling out-of-stock SKUs** when order workflows lack atomic inventory validation.
- **Lack of auditability** when stock levels change manually without reason tracking.
- **Delayed reorder visibility**, leading to stockouts or excess capital tied up in slow-moving SKUs.

StockPilot addresses these issues with role-aware JWT authentication, atomic stock enforcement, automated low-stock/out-of-stock alerts, and real-time MongoDB aggregations.

---

## 3. Features

- **Authentication & User Management**
  - User registration, login, logout, profile management, and password changes
  - `bcrypt` password hashing (12 salt rounds) and stateless JWT Bearer authentication
  - Role-based authorization (`admin`, `manager`, `staff`) and rate-limited auth endpoints
- **Live SaaS Dashboard**
  - Real-time KPI cards: Total Products, Inventory Units, Inventory Value (Cost & Retail), Low-Stock Items, Out-of-Stock Items, Total Suppliers
  - Interactive Recharts visualizations: Monthly Purchase & Sales Activity (6/12 months) and Stock Distribution by Category
  - Stock Attention List and Recent Inventory Transactions feed
- **Product Management**
  - Full CRUD with SKU uniqueness validation, optional barcode & image URL, cost/selling pricing, minimum stock threshold, and unit of measurement
  - Search (name, SKU, barcode, brand), category & stock-status filtering, multi-column sorting, and pagination
  - Dedicated Product Detail view with valuation breakdown and SKU movement history
- **Inventory Operations & Alerts**
  - Stock-In, Stock-Out (with negative-stock prevention), Manual Adjustment (with mandatory reason), and Stock Transfer between warehouse locations
  - Automated Low-Stock and Out-of-Stock alert queues with quick restock actions
  - Filterable, paginated Inventory Ledger (`InventoryTransaction`)
- **Category & Supplier Management**
  - Category CRUD with aggregated product counts and safe deletion (blocks deletion if products exist unless reassigned to another category)
  - Supplier CRUD with validation, linked product directory, and referential integrity checks
- **Purchase & Sales Workflows**
  - Multi-item Purchase Orders with auto-generated/custom unique PO numbers, tax/discount calculation, and automatic stock replenishment
  - Multi-item Sales Invoices with customer details, payment method tracking, automatic stock deduction, and strict overselling prevention
- **Inventory Reports & CSV Export**
  - 8 live reports: Current Inventory, Low-Stock Products, Out-of-Stock Products, Inventory Valuation, Purchase History, Sales History, Stock Movements, and Category-Wise Inventory
  - Date range, category, and search filters plus RFC-4180 CSV export

---

## 4. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, JavaScript (ES6+), Tailwind CSS, React Router v7, Axios, Recharts, Lucide React |
| **Backend** | Node.js, Express.js, JWT (`jsonwebtoken`), `bcrypt`, `express-validator`, `express-rate-limit`, `helmet`, `cors`, `morgan` |
| **Database** | MongoDB, Mongoose ODM |
| **Testing** | Jest, Supertest, `mongodb-memory-server` (`MongoMemoryReplSet`) |
| **Tooling & Deployment** | Git, GitHub, Postman, `dotenv`, Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

## 5. Architecture

StockPilot uses a clean, modular client-server architecture:

```text
stockpilot/
├── client/                         # React + Vite + Tailwind CSS SPA
│   ├── src/
│   │   ├── components/             # Reusable UI library (DataTable, Modal, StatsCard, Sidebar, Navbar, etc.)
│   │   ├── context/                # AuthContext, ToastContext
│   │   ├── hooks/                  # useDebounce
│   │   ├── layouts/                # DashboardLayout, AuthLayout
│   │   ├── pages/                  # Dashboard, Products, ProductDetail, Inventory, Categories, Suppliers, Purchases, Sales, Reports, Profile, Login, Register
│   │   ├── services/               # Axios client with JWT interceptor + per-resource API modules
│   │   ├── utils/                  # Currency/date formatters, CSV blob download
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vercel.json                 # SPA rewrite rule for Vercel
│   └── .env.example
├── server/                         # Express.js + Mongoose REST API
│   ├── src/
│   │   ├── config/                 # Environment loader & MongoDB connector
│   │   ├── controllers/            # HTTP request/response handlers
│   │   ├── middleware/             # auth, authorize, validate, rateLimiter, errorHandler
│   │   ├── models/                 # 7 Mongoose schemas with indexes & validation
│   │   ├── routes/                 # Modular REST routers under /api/*
│   │   ├── services/               # Business logic & atomic inventory workflows
│   │   ├── utils/                  # ApiError, ApiResponse, asyncHandler, transaction helper, CSV builder, seed script
│   │   ├── validators/             # express-validator schemas
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/                      # Jest + Supertest integration test suites
│   ├── jest.config.js
│   └── .env.example
├── docs/
│   ├── StockPilot.postman_collection.json
│   └── screenshots/                # Live UI screenshots
├── render.yaml                     # Render deployment blueprint
└── README.md
```

### Atomic Transaction Strategy
Stock mutations in `server/src/utils/transaction.js` use `runWithTransaction()`, which executes inside a MongoDB multi-document session (`session.withTransaction`) when connected to a replica set (e.g., MongoDB Atlas or `MongoMemoryReplSet`) and gracefully falls back to atomic conditional `findOneAndUpdate({ _id, stockQuantity: { $gte: qty } })` with compensating rollbacks on standalone MongoDB instances.

---

## 6. Database Schema Overview

1. **User**: `name`, `email` (unique, lowercase), `password` (hashed, `select: false`), `role` (`admin` | `manager` | `staff`), `jobTitle`, `isActive`, `lastLoginAt`, timestamps.
2. **Category**: `name` (unique), `description`, `isDemo`, `createdBy` (`User`), timestamps.
3. **Supplier**: `name`, `companyName`, `contactPerson`, `email`, `phone`, `address`, `notes`, `isActive`, `isDemo`, `createdBy` (`User`), timestamps.
4. **Product**: `name`, `sku` (unique, uppercase), `barcode` (sparse index), `description`, `category` (`Category`), `supplier` (`Supplier`), `brand`, `costPrice`, `sellingPrice`, `stockQuantity`, `minStockThreshold`, `unit`, `imageUrl`, virtual `stockStatus`, `isDemo`, `createdBy` (`User`), timestamps + text index on `name`, `sku`, `brand`, `barcode`.
5. **InventoryTransaction**: `product` (`Product`), `type` (`STOCK_IN` | `STOCK_OUT` | `ADJUSTMENT` | `TRANSFER` | `PURCHASE` | `SALE`), `quantity`, `quantityDelta`, `previousStock`, `newStock`, `referenceType`, `referenceId`, `referenceNumber`, `fromLocation`, `toLocation`, `reason`, `notes`, `performedBy` (`User`), `isDemo`, timestamps.
6. **Purchase**: `poNumber` (unique), `supplier` (`Supplier`), `items[]` (`product`, `productName`, `sku`, `quantity`, `unitCost`, `lineTotal`), `subtotal`, `tax`, `discount`, `totalAmount`, `status`, `purchaseDate`, `notes`, `createdBy` (`User`), `isDemo`, timestamps.
7. **Sale**: `invoiceNumber` (unique), `customerName`, `customerEmail`, `customerPhone`, `paymentMethod`, `items[]` (`product`, `productName`, `sku`, `quantity`, `unitPrice`, `costPrice`, `lineTotal`), `subtotal`, `tax`, `discount`, `totalAmount`, `status`, `saleDate`, `notes`, `createdBy` (`User`), `isDemo`, timestamps.

---

## 7. API Documentation

Base URL: `/api` (Postman collection available at `docs/StockPilot.postman_collection.json`).  
All endpoints except `/api/health`, `/api/auth/register`, and `/api/auth/login` require `Authorization: Bearer <token>`.

| Group | Method & Endpoint | Description |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Service and database connection status |
| **Auth** | `POST /api/auth/register` | Register a new user account (returns JWT) |
| | `POST /api/auth/login` | Authenticate user and return JWT |
| | `POST /api/auth/logout` | Sign out current session |
| | `GET /api/auth/profile` | Fetch authenticated user profile |
| | `PUT /api/auth/profile` | Update user name and job title |
| | `PUT /api/auth/change-password` | Change account password |
| **Dashboard** | `GET /api/dashboard/summary` | Live KPIs, low-stock items, and recent transactions |
| | `GET /api/dashboard/charts?months=6` | Monthly purchase/sales activity and category distribution |
| **Products** | `GET /api/products` | Paginated list with search, category, stockStatus, sortBy, sortOrder |
| | `GET /api/products/:id` | Product details and latest 10 transactions |
| | `POST /api/products` | Create product (validates SKU uniqueness; logs opening stock) |
| | `PUT /api/products/:id` | Update product (logs adjustment if stock changes) |
| | `DELETE /api/products/:id` | Delete product (`admin` / `manager`) |
| **Inventory** | `GET /api/inventory/transactions` | Paginated ledger with type, search, and date filters |
| | `GET /api/inventory/alerts` | Low-stock and out-of-stock product lists |
| | `POST /api/inventory/stock-in` | Increment stock and record `STOCK_IN` transaction |
| | `POST /api/inventory/stock-out` | Decrement stock (blocks negative stock) and log `STOCK_OUT` |
| | `POST /api/inventory/adjust` | Set exact stock count with mandatory reason (`admin` / `manager`) |
| | `POST /api/inventory/transfer` | Log stock transfer between warehouse locations |
| **Categories** | `GET /api/categories` | List categories with aggregated product counts & stock units |
| | `GET /api/categories/:id` | Category details and assigned products |
| | `POST /api/categories` | Create category (`admin` / `manager`) |
| | `PUT /api/categories/:id` | Update category (`admin` / `manager`) |
| | `DELETE /api/categories/:id` | Delete category (requires `reassignToCategoryId` if products exist) |
| **Suppliers** | `GET /api/suppliers` | Paginated supplier directory with SKU counts |
| | `GET /api/suppliers/:id` | Supplier details and supplied products |
| | `POST /api/suppliers` | Add supplier (`admin` / `manager`) |
| | `PUT /api/suppliers/:id` | Update supplier (`admin` / `manager`) |
| | `DELETE /api/suppliers/:id` | Delete supplier (blocked if linked to products/purchases) |
| **Purchases** | `GET /api/purchases` | Paginated purchase orders with search and date range |
| | `GET /api/purchases/:id` | Purchase order details |
| | `POST /api/purchases` | Record PO and atomically increment product stock |
| **Sales** | `GET /api/sales` | Paginated sales invoices with search, paymentMethod, date range |
| | `GET /api/sales/:id` | Sales invoice details |
| | `POST /api/sales` | Confirm sale (blocks insufficient stock) and deduct stock |
| **Reports** | `GET /api/reports/:type` | Generate JSON report (`current-inventory`, `low-stock`, `out-of-stock`, `inventory-valuation`, `purchase-history`, `sales-history`, `stock-movements`, `category-inventory`) |
| | `GET /api/reports/:type/export` | Download RFC-4180 CSV file for any report type |

---

## 8. Installation Instructions

### Prerequisites
- **Node.js** `>= 18.x` (tested on Node `v22.17.1`)
- **npm** `>= 9.x`
- **MongoDB** (local `mongod` instance or MongoDB Atlas connection string — optional if using `dev:memory` evaluation mode)

### Install Dependencies
```bash
git clone <your-repo-url> stockpilot
cd stockpilot
npm run install:all
```

---

## 9. Environment Variable Instructions

Copy the example environment files and configure your secrets before starting:

### Backend (`server/.env`)
```bash
cp server/.env.example server/.env
```
| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | Express API port | `5000` |
| `NODE_ENV` | Runtime environment | `development` or `production` |
| `MONGO_URI` | MongoDB connection URI | `mongodb://127.0.0.1:27017/stockpilot` |
| `JWT_SECRET` | Secret key for signing JWTs (32+ chars in prod) | `<random-secret>` |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CLIENT_URL` | Allowed CORS origin(s), comma-separated | `http://localhost:5173` |
| `RATE_LIMIT_WINDOW_MS` | Auth rate-limit window (ms) | `900000` |
| `RATE_LIMIT_MAX_AUTH` | Max auth requests per window | `30` |
| `USE_MEMORY_DB` | Use in-memory MongoDB replica set in dev | `false` (or `true` for zero-setup local preview) |

### Frontend (`client/.env`)
```bash
cp client/.env.example client/.env
```
| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_URL` | Backend REST API base URL | `http://localhost:5000/api` |

---

## 10. Local Development Commands

### Option A: Standard MongoDB / MongoDB Atlas
```bash
# 1. Seed demo data (6 categories, 5 suppliers, 18 products, purchases, sales, transactions)
npm run seed

# 2. Start backend API (port 5000)
npm run server

# 3. In a second terminal, start Vite frontend (port 5173)
npm run client
```

### Option B: Zero-Setup Local Evaluation (In-Memory Replica Set)
If MongoDB is not installed locally, start the backend with an ephemeral in-memory MongoDB replica set that auto-seeds demo data:
```bash
# Terminal 1
npm run server:memory

# Terminal 2
npm run client
```

**Demo Credentials** (auto-seeded with `isDemo: true` badges on sample records):
- **Admin**: `admin@stockpilot.io` / `Demo@1234`
- **Manager**: `manager@stockpilot.io` / `Demo@1234`

### Production Build Check
```bash
npm run build
```

---

## 11. Testing Instructions

The backend includes a full **Jest + Supertest** integration test suite backed by `MongoMemoryReplSet` (testing real MongoDB transactions, validation, auth, stock invariants, and CSV exports):

```bash
npm test
```

Covered test suites (`server/tests/`):
- `auth.test.js`: registration, duplicate email rejection, login, invalid credentials, JWT protection, profile updates
- `products.test.js`: product CRUD, SKU uniqueness (`409`), negative price validation (`400`), search/filtering, stock adjustment logging
- `inventory.test.js`: stock-in, stock-out, negative stock prevention, low-stock alerts, transfers, manual adjustments, ledger counts
- `purchases_sales.test.js`: multi-item purchase restocking, multi-item sale deduction, overselling prevention, invalid order handling
- `suppliers_categories_reports.test.js`: category & supplier integrity (`409` when referenced), category reassignment on delete, live dashboard aggregations, valuation report & CSV export

---

## 12. Screenshots

> Captured from the live running StockPilot application (`http://localhost:5173/`).

### Login
![StockPilot Login](docs/screenshots/login.png)

### Executive Dashboard
![StockPilot Dashboard](docs/screenshots/dashboard.png)

### Product Catalog
![StockPilot Products](docs/screenshots/products.png)

### Inventory Operations & Ledger
![StockPilot Inventory](docs/screenshots/inventory.png)

### Sales & Invoices
![StockPilot Sales](docs/screenshots/sales.png)

### Inventory Valuation Report & CSV Export
![StockPilot Reports](docs/screenshots/reports.png)

---

## 13. Deployment Preparation

- **Frontend (Vercel)**: Connect `client/` as root directory, build command `npm run build`, output directory `dist`, and set `VITE_API_URL` to your deployed API URL. `client/vercel.json` handles SPA client-side routing rewrites.
- **Backend (Render)**: `render.yaml` configures the `stockpilot-api` Node web service (`rootDir: server`, `healthCheckPath: /api/health`). Set `MONGO_URI` (MongoDB Atlas) and `CLIENT_URL` (your Vercel URL) in Render's environment settings.
- **Database (MongoDB Atlas)**: Provision an M0/dedicated cluster, whitelist Render egress or configure VPC/network access, and supply the SRV URI as `MONGO_URI`.

---

## 14. Known Limitations

- **Single-Warehouse Stock Model**: `Product.stockQuantity` tracks company-wide on-hand quantity; stock transfers record `fromLocation` -> `toLocation` movements in the ledger rather than maintaining separate per-bin quantity balances.
- **Stateless JWT Logout**: Logout clears client credentials immediately; implementing server-side token revocation (e.g., Redis blacklist) is left for multi-device session invalidation.
- **No Automated Frontend Unit Test Suite**: Automated tests focus on Express + MongoDB integration workflows via Jest + Supertest, supplemented by `vite build` verification and live browser QA.

---

## 15. Future Improvements

- Multi-warehouse bin-level stock quantities (`WarehouseStock` collection)
- Role-management admin UI to invite staff and toggle `admin` / `manager` / `staff` permissions
- Automated reorder suggestions and PDF invoice / PO generation
- Frontend component tests using Vitest + React Testing Library

---

## 16. AI Development Tool Usage Documentation

Below are the specific tasks performed with AI assistance during the development of StockPilot, what was generated, what was independently verified, and the outcome:

| # | Specific Task | What Was Generated | Independent Verification Performed | Outcome |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Backend Architecture, Schemas & Transaction Strategy** | Generated the 7 Mongoose models, indexes, Express middleware (`authenticate`, `authorize`, `validate`, `errorHandler`), and `runWithTransaction` helper with standalone MongoDB fallback. | Executed Jest + Supertest integration tests (`auth.test.js`, `products.test.js`, `suppliers_categories_reports.test.js`) against `MongoMemoryReplSet`. | All schema constraints, unique SKU/email checks, and referential integrity guards passed. |
| 2 | **Transactional Inventory, Purchase & Sales APIs** | Generated service-layer logic for atomic stock-in/out, adjustments, transfers, multi-item purchases, oversell-protected sales, dashboard aggregations, and CSV exports. | Executed `inventory.test.js` and `purchases_sales.test.js`, plus live UI sale creation (`INV-20261213-F0D0`) verifying automatic stock deduction (`74 -> 73`) and updated valuation (`$26,372.50 -> $26,344.50`). | Zero negative-stock or orphaned-transaction defects; atomic consistency confirmed. |
| 3 | **React SaaS Dashboard & Reusable Component Library** | Generated `DashboardLayout`, dark `Sidebar`, `Navbar`, reusable components (`DataTable`, `Modal`, `StatsCard`, `ConfirmDialog`, `ToastContext`), Recharts charts, and all 11 application pages. | Verified production compilation via `npm run build` (`vite build`) and inspected rendered pages in a live browser at `1280x800`, which identified KPI truncation and table horizontal overflow issues that were subsequently fixed and re-verified. | Clean `vite build` output, zero console/network errors, and zero horizontal overflow across Dashboard, Products, and Inventory at `1280x800`. |
| 4 | **Demo Seeder, Postman Collection & Deployment Configs** | Generated `server/src/utils/seed.js` (`isDemo: true` records), `docs/StockPilot.postman_collection.json`, `render.yaml`, and `client/vercel.json`. | Booted the live API in `USE_MEMORY_DB=true` mode, verified 6 categories / 5 suppliers / 18 products seeded cleanly, and confirmed live charts and reports rendered from seeded records. | Repository is self-contained, documented, and ready for GitHub submission and cloud deployment. |
