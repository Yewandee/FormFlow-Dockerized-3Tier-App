# FormFlow — Dockerized 3-Tier App

FormFlow is a small request-capture application built as three isolated tiers:

- **Frontend:** React and Vite, served by Nginx in production
- **Backend:** Node.js and Express REST API
- **Database:** PostgreSQL with a persistent Docker volume

Only the frontend publishes a host port. Nginx forwards `/api` requests to the backend over a private Docker network, and only the backend can reach PostgreSQL.

## Run all three tiers with Docker

1. Copy `.env.example` to `.env`.
2. Replace `POSTGRES_PASSWORD` with a strong local password.
3. Start the stack:

   ```bash
   docker compose up --build
   ```

4. Open `http://localhost`.

Stop the containers without deleting submitted data:

```bash
docker compose down
```

To deliberately remove the local database volume as well, run `docker compose down --volumes`.

## Run the projects during development

You do not need Docker or PostgreSQL while learning and testing the frontend and backend. In one terminal, start the backend:

```bash
cd backend
npm install
npm run dev
```

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite serves the frontend at `http://localhost:5173` and proxies `/api` to `http://localhost:3000`.

During normal npm development, the backend uses an in-memory store. Submissions remain available while the backend is running and reset when it restarts. The console confirms this mode:

```text
FormFlow API listening on port 3000 using memory storage
```

This memory mode is only a learning convenience. Docker Compose explicitly sets `DATA_STORE=postgres`, so the final three-tier application persists submissions in PostgreSQL.

### Optional: test the local backend against PostgreSQL

When you are ready to study the database connection—but before containerizing the frontend and backend—copy `.env.example` to `.env`, replace its example password, and start only PostgreSQL:

```powershell
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d database
$env:DATA_STORE = "postgres"
cd backend
npm start
```

The development override binds PostgreSQL only to `127.0.0.1:5432`. Remove the temporary PowerShell variable with `Remove-Item Env:DATA_STORE` before returning to memory mode.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health/live` | Confirms the backend process is running |
| `GET` | `/api/health/ready` | Confirms the selected submission store is ready |
| `GET` | `/api/submissions` | Returns the 50 most recent requests |
| `POST` | `/api/submissions` | Validates and stores a new request |

Example request body:

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "subject": "Product demonstration",
  "message": "Please help us arrange a product demonstration next week."
}
```

## Useful checks

```bash
cd frontend
npm run lint
npm run build

cd ../backend
npm test
```

Secrets belong in the untracked `.env` file or in the deployment platform's secret store. Do not commit `.env`, database passwords, Docker Hub tokens, or SSH keys.

