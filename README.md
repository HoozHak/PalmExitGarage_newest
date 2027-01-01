# DH MotorWorks

A private shop management application built with PostgreSQL, Express, React and Node.js (PERN). The existing DH MotorWorks branding and React screens are retained.

## Architecture

- React and Vite build the browser interface in `frontend`.
- Express and Node.js serve the frontend and JSON API from a single Render web service.
- PostgreSQL on Neon stores shop records. The `pg` pool uses a server-only `DATABASE_URL`.
- All frontend requests use relative `/api` URLs. Vite proxies those requests in development, and Express handles them directly in production.
- The PostgreSQL schema is initialized on startup using an idempotent transaction. An empty vehicle catalog is populated with the existing reference data.

## Run locally

Use Node.js 22 or 24. Create a PostgreSQL database. If using Docker Desktop, create a root `.env` containing a unique `POSTGRES_PASSWORD`, then run `docker compose up -d db`. The new compose setup creates a separate PostgreSQL volume. It does not modify the previous MySQL data volume.

Copy `server/.env.example` to `server/.env`. Set `DATABASE_URL` to your local PostgreSQL connection string or the dedicated Neon development database.

From the project root:

```powershell
npm ci --prefix server
npm ci --prefix frontend
npm run migrate
```

Run these in two terminals:

```powershell
npm run dev --prefix server
npm run dev --prefix frontend
```

Open http://localhost:5174. The API is on port 5000. To test the production build locally:

```powershell
npm run build --prefix frontend
npm start
```

Open http://localhost:5000.

Optional catalog seeds are separate commands:

```powershell
npm run seed-vehicles --prefix server
npm run seed-labor --prefix server
npm run seed-parts --prefix server
```

Vehicle and labor seeds skip existing matches. The [parts catalog](PARTS.md) loads once during migration. The seed-parts command runs the same migration and will not reset an initialized catalog. Check prices, fit and stock before billing.

## Sales tax for ordinary repairs

For vehicles picked up at the shop in the City of San Bernardino, the combined sales tax rate is 8.75% as of December 2026. Enter the combined percentage once in Shop Settings. Quick quotes and new orders tax separately listed retail parts only. Ordinary repair labor and installation on used vehicles are excluded. This calculation does not cover fabrication, installation on new vehicles or special fees.

The upgrade sets the shop rate once and keeps historical order amounts unchanged. Earlier orders used the entire subtotal as the tax base. Review those separately before filing. The report includes approved, started and completed orders by creation date and does not track payment.

Check the [CDTFA rate lookup](https://gis.cdtfa.ca.gov/) and [auto repair guidance](https://cdtfa.ca.gov/industry/auto-repair-garages/industry-topics.htm) when rates or services change.

## Neon database

1. Sign into https://console.neon.tech and create a dedicated project/database for DH MotorWorks.
2. Select Connect and copy the pooled PostgreSQL connection URL. Keep it private and use the server environment only.
3. Set `DATABASE_URL` in Render to that URL. The backend validates PostgreSQL URLs and requires verified TLS for Neon.
4. The backend applies `server/schema.sql` and seeds the vehicle reference catalog on its first startup.

The schema includes customer and vehicle records, vehicle reference, inventory/parts, labor, work orders, itemized parts and labor, signatures and tax settings.

### Existing MySQL records

The earlier project used MySQL. Existing customer records, vehicles, work orders, and inventory have not been transferred by this code conversion. Preserve the old MySQL volume and make a backup before attempting any import. Export and transform those records into the new PostgreSQL schema, preserving foreign keys and identities, then validate record counts and totals in a separate test database before using production. The vehicle reference identifier is now `id`; prices remain integer cents. Do not import the local MySQL backup SQL directly into PostgreSQL.

## Render deployment

Use a single Render Node Web Service with the GitHub repository for this project. `render.yaml` describes the service and free plan; review the plan before deployment. Alternatively create a Web Service manually with the following fields.

| Setting | Value |
| --- | --- |
| Root directory | Repository root |
| Build command | `npm run build` |
| Start command | `npm start` |
| Health check | `/api/health` |
| NODE_ENV | production |
| NODE_VERSION | 22.22.0 |
| DATABASE_URL | Dedicated Neon connection string |
| SHOP_USERNAME | Your private shop username |
| SHOP_PASSWORD | A unique strong shop password |

The Render port is provided through its environment. The compiled React application is served by Express, including browser refreshes on nested routes. Production access requires the username and password on both the website and API. The public health endpoint reveals only service status. Do not deploy the app without HTTPS, shop access configured, and a password known only to authorized employees.

### Work order signatures and customer PDFs

Choose **Review and sign work order** after selecting parts and labor. The customer can draw or type their signature and approve the displayed total. Back keeps the draft. Unsigned estimates and approved jobs also offer **Get signature** in Work Orders → View. New signed orders preserve the authorized line descriptions and terms. Older orders use current catalog descriptions.

Choose **Download PDF** after signing or from Work Orders → View. Attach the downloaded file in your email app. Keep customer PDFs private. Repair notes and internal costs are excluded. For automatic customer email, verify the sender in Brevo, set BREVO_API_KEY, SHOP_EMAIL and SHOP_REPLY_TO in Render’s private environment, and redeploy. Use Shop Settings → Customer email to send a test to the shop inbox and enable automatic emails. Only future events trigger messages. Approval and signing send PDF copies, Started and Cancelled send updates, and Complete sends a service receipt with pickup information. Each event sends once per work order. Check Work Orders → View → Email customer for activity and manual resends. Provider acceptance does not establish delivery. Check the provider activity log before retrying an unconfirmed message. A change to the sender, provider or reply address requires enabling automatic email again.


### Backups and records

The old file-based MySQL backup/restore endpoints were unsafe for a hosted server and are retired. Use Neon restore capabilities (depending on your plan), or PostgreSQL `pg_dump` and `pg_restore` using a direct database connection. Store backups privately. Do not restore old MySQL backups into PostgreSQL. The inventory screen still supports counts and explicitly confirmed record deletion; deletes can cascade to the linked orders.

## Validation

The integration test requires the isolated PostgreSQL test instance at 127.0.0.1:55432. It creates synthetic records only and must never point at the shop's real database. It covers schema setup, authentication, React route serving, customer and vehicle CRUD, vehicle catalog, stock, labor, tax, estimates, approval and signature inventory deductions, concurrent approvals, failed order rollback, reports, and deletion. Build the React frontend before running it.

The old MySQL-specific scripts, saved email config, and flash-drive installer files from the original working directory are intentionally excluded from this PERN repair. The original project retains them until a reviewed transfer. Rotate any database or email credentials previously tracked in Git.
