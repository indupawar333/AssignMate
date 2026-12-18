# AssignMate - Your Personal Study Planner

Student Assignment Tracker built with the MERN stack and MongoDB Atlas.
Record assignments, set deadlines, and track pending and completed work by subject.

```
React (Vite, :5173) -> Axios -> Express (:5000) -> Mongoose -> MongoDB Atlas (database: AssignMate)
```

## What was and was not tested

Written and checked: backend files pass `node --check`; every frontend `.js`/`.jsx` file passes a TypeScript syntax parse.
**NOT tested:** the app has not been run against a live MongoDB Atlas cluster, `npm install` was not run, and the UI was not opened in a browser (the build environment had no network and no access to your Atlas credentials). Work through "Testing" below on your machine and fix anything it finds. Test 10 (network recovery) is yours to perform.

## Project structure

```
assignmate/
  package.json            root scripts (npm run dev starts both servers)
  backend/
    server.js             startup sequence [1/3] [2/3] [3/3], /api/health
    config/db.js          validation, pooled connection, event monitoring
    models/Assignment.js  Mongoose schema
    controllers/assignmentController.js
    routes/assignmentRoutes.js
    middleware/requireDb.js, errorHandler.js
    .env.example  .gitignore  package.json
  frontend/
    index.html  vite.config.js  package.json  .env.example
    src/
      main.jsx  App.jsx  index.css
      components/  Sidebar Navbar AssignmentForm AssignmentCard StateBox
      pages/       Dashboard AddAssignment ManageAssignments Analytics
      services/    assignmentService.js   (Axios)
      hooks/       useDbStatus.js         (polls /api/health)
      utils/       deadline.js stats.js subjectColor.js
```

Two small additions to the schema you specified: an optional `clientRequestId` (unique, sparse) used to prevent duplicate inserts on retry (see "How duplicates are prevented").

## 1. MongoDB Atlas setup

1. Create an account at https://www.mongodb.com/cloud/atlas and sign in.
2. Create a **project** named `AssignMate`.
3. Click **Create** (Build a Database) and choose the **Free** tier. Pick the region closest to you (e.g. Mumbai). Create the cluster.
4. **Database Access** -> Add New Database User -> authentication "Password". Choose a username and a strong password, role "Read and write to any database". Avoid special characters in the password if you can; otherwise encode them (below).
5. **Network Access** -> Add IP Address. Choose "Add current IP address". If your IP changes (college Wi-Fi, hotspot), either add the new IP each time or add `0.0.0.0/0` (allows any IP; acceptable for a college demo only with a strong password).
6. **Database** -> your cluster -> **Connect** -> **Drivers** -> Node.js. Copy the connection string. It looks like `mongodb+srv://user:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority`.
7. In the backend folder, copy `.env.example` to `.env` and set `MONGO_URI`. Insert the database name `AssignMate` between `.net/` and `?`:
   `mongodb+srv://myuser:MyPass123@cluster0.abcde.mongodb.net/AssignMate?retryWrites=true&w=majority`
8. Start the backend (section 2) and confirm you see `[3/3] MongoDB connected successfully!`.
9. Open http://localhost:5000/api/health. It should show `"status": "OK"`.
10. Open the frontend, add an assignment, then check Atlas.
11. Where the records are: **Atlas -> Database -> Browse Collections -> AssignMate -> assignments**. The database and collection appear only after the first assignment is saved.

**Special characters in the password:** URL-encode them: `@` -> `%40`, `#` -> `%23`, `/` -> `%2F`, `:` -> `%3A`, `?` -> `%3F`, `%` -> `%25`, space -> `%20`. Example: `p@ss#1` becomes `p%40ss%231`. Use the encoded form only inside `MONGO_URI`.

Never put the connection string in React code and never commit `backend/.env` (it is in `.gitignore`).

## 2. Running the project

Both servers must be running. Opening http://localhost:5173 does not start the backend.

Two terminals:
```
cd backend
npm install
npm start          # or: npm run dev (auto-restarts on file changes)
```
```
cd frontend
npm install
npm run dev
```

One terminal (optional): from the project root run `npm run install:all` once, then `npm run dev`. This launches both with `concurrently`. The backend still connects to Atlas before it starts listening; the frontend simply shows a red "Backend not reachable" indicator until it does.

URLs: Frontend http://localhost:5173, Backend http://localhost:5000, Health http://localhost:5000/api/health

Expected backend output after real success:
```
[1/3] Loading environment variables...
[2/3] Connecting to MongoDB Atlas...
[3/3] MongoDB connected successfully!

Database: AssignMate
Server: http://localhost:5000
API: http://localhost:5000/api/assignments
Status: READY
```
If a step fails, the real error is printed with a hint and the server is not started.

## 3. API

| Method | Path | Purpose |
|---|---|---|
| GET | /api/assignments | list all |
| GET | /api/assignments/:id | one |
| POST | /api/assignments | create (201; 200 if the same `clientRequestId` was already saved) |
| PUT | /api/assignments/:id | update |
| PATCH | /api/assignments/:id/status | `{ "status": "Completed" }` |
| DELETE | /api/assignments/:id | delete |
| GET | /health (alias /api/health) | MongoDB `ping` check: 200 if reachable, 503 otherwise |

Status codes: 200, 201, 400 (invalid input or invalid ObjectId), 404, 500, 503 (database unavailable).

## 4. How the reliable connection works

- `backend/config/db.js` checks `.env`, `MONGO_URI` format, placeholders, password encoding and the database name `AssignMate` before connecting, then pings Atlas.
- One Mongoose connection with a pool (`maxPoolSize: 10`, `minPoolSize: 1`), 10s server-selection and connect timeouts, 10s heartbeat. Only options supported by Mongoose 8 are used. No manual reconnect loop: after the first successful connection the MongoDB driver reconnects by itself, so no duplicate connections are created.
- Events `connected`, `disconnected`, `reconnected`, `error` and `close` are logged and tracked. Status: **green** connected, **yellow** reconnecting (driver is retrying), **red** disconnected (not recovered within 60 seconds, or backend unreachable). The frontend polls `/api/health` every 5 seconds and reloads assignments automatically when Atlas comes back.
- While Atlas is down, `/api/assignments` returns 503 with a clear message. There is no mock data and no fallback storage.
- Data lives only in Atlas, so it survives browser refreshes, frontend/backend restarts and computer restarts.
- At startup the backend retries the connection with exponential backoff (1s, 2s, 4s ... capped at 30s, with jitter) up to `DB_MAX_STARTUP_ATTEMPTS` times (default 8). Wrong credentials and configuration mistakes are not retried. If every attempt fails it prints the real error and exits. See "Connection management and monitoring" below.

### How duplicates are prevented
The Add form creates one random `clientRequestId` per save and reuses it for every retry of that save. The `assignments` collection has a unique index on it. If a retry arrives after the first request already succeeded, MongoDB rejects the second insert and the API returns the existing document (HTTP 200, `duplicate: true`). If the network drops and the outcome is unknown, the form says so and tells the user to press Save again, which is safe.

### Limits no code can remove (do not expect a 30-day guarantee)
- **Atlas free cluster inactivity:** Atlas documentation states that inactive Free clusters are paused automatically after 30 days (older community posts mention 60). Your data is kept, but you must resume the cluster in the Atlas UI. Using the app regularly keeps it active. Verify the current rule at https://www.mongodb.com/docs/atlas/pause-terminate-cluster/.
- **Free tier limits:** 512 MB storage, about 100 operations/second, a weekly data-transfer cap, and no backups. Export your data (`mongodump`) if it matters.
- **IP Access List:** if your public IP changes and it is not allowed in Network Access, Atlas rejects the connection until you add it.
- **Internet dependency:** no internet means no Atlas. The app shows yellow/red and recovers when the connection returns.
- **Backend must be running:** the backend runs on your computer, so it must be started after each reboot. Free cloud hosts also sleep when idle.
- **Credentials:** deleting the database user or changing its password breaks the connection until `.env` is updated.

## 5. Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `backend/.env was not found` | `.env` missing | Copy `backend/.env.example` to `backend/.env`, fill it in, restart. |
| `MONGO_URI is not defined` | empty or misnamed variable | The line must start with `MONGO_URI=` with no spaces or quotes. Restart the backend. |
| Placeholders still in `MONGO_URI` | example values not replaced | Paste your real Atlas connection string and add `/AssignMate` before `?`. |
| Wrong database name | URI ends with `.net/?` or another name | Use `...mongodb.net/AssignMate?retryWrites=true&w=majority`. |
| Bad auth / authentication failed | wrong user or password | Atlas -> Database Access -> edit the user -> set a new password -> update `.env`. Encode special characters. |
| Special characters in password | `@ # / : ?` break the URI | URL-encode them (table in section 1). |
| `ECONNREFUSED` | no internet, VPN/firewall, or cluster paused | Check connection; disable VPN; in Atlas, resume the cluster if it shows Paused. |
| `ENOTFOUND` / `querySrv` | cluster hostname wrong or DNS blocked | Re-copy the host from Atlas; try another network or DNS (8.8.8.8). |
| IP not allowed / "Could not connect to any servers" | your IP is not in Network Access | Atlas -> Network Access -> add current IP (or `0.0.0.0/0` for a demo). Wait about a minute. |
| Atlas cluster paused or unavailable | free cluster inactivity pause | Atlas -> Database -> Resume. Then restart the backend. |
| Port 5000 already in use | another program or old backend | Stop it, or set another `PORT` in `backend/.env` and `VITE_API_URL` in `frontend/.env`. |
| CORS error in browser console | frontend not at `CLIENT_URL` | Open http://localhost:5173 (strict port), or set `CLIENT_URL` in `backend/.env` to the exact frontend URL. Restart backend. |
| Axios "Network Error" / "Cannot reach the backend" | backend not running | Start it (`cd backend && npm start`) and check http://localhost:5000/api/health. |
| React cannot connect to backend | wrong API URL or port | Check `VITE_API_URL` (default `http://localhost:5000`). Restart `npm run dev` after changing env files. |
| Mongoose validation errors (400) | missing title/subject/deadline or invalid values | Fix the form fields; the message says which. |
| Temporary internet interruption | Wi-Fi drop | The indicator turns yellow, API calls return 503, saved data stays safe. It returns to green automatically. If a save was in flight, press Save again (no duplicate). |
| Disconnection and reconnection | Atlas failover or network loss | Watch the backend terminal for `RECONNECTING` then `CONNECTED`. If red for a long time, check Atlas Network Access and cluster status. |
| `Port 5173 is already in use` (Vite) | another dev server | Close it. The port is fixed on purpose so CORS keeps working. |

## 6. Testing

1. **Add Assignment:** add one; confirm a document appears in Atlas under AssignMate -> assignments.
2. **Browser refresh:** refresh; the assignment is still listed.
3. **Edit:** change title/description in Manage; confirm the change in Atlas.
4. **Change status:** click "Mark completed"; Atlas shows `"status": "Completed"`.
5. **Delete:** delete one; the document disappears from Atlas.
6. **Multiple subjects:** add assignments in 3 subjects; Dashboard and Analytics counts match the data.
7. **Restart backend:** stop (Ctrl+C) and `npm start`; records remain.
8. **Restart frontend:** stop and `npm run dev`; records are fetched again from Atlas.
9. **Health:** open `/api/health`; it shows connected. Then try step 10.
10. **Recovery (you perform this):** turn Wi-Fi off for about 20 seconds: indicator goes yellow, saving shows an error, health returns 503. Turn Wi-Fi on: it returns to green on its own and data is intact. Also test the duplicate guard by pressing Save again after an error: Atlas should contain one document.

Quick API check from a terminal:
```
curl http://localhost:5000/api/health
curl -X POST http://localhost:5000/api/assignments -H "Content-Type: application/json" -d "{\"title\":\"Test\",\"subject\":\"Maths\",\"deadline\":\"2026-12-31\",\"clientRequestId\":\"abc-1\"}"
```
Running the POST twice returns 201 then 200 with `duplicate: true`, and Atlas shows one document.

## 7. Architecture for the viva

- **MongoDB Atlas:** cloud database; the only storage. Collection `assignments` in database `AssignMate`.
- **Mongoose:** defines the schema (types, enums, required fields), validates data, and runs queries. The model is the single place that describes an assignment.
- **Express:** REST API. Routes map URLs to controller functions; controllers validate input and return JSON with proper status codes; middleware handles "database down" (503) and errors.
- **React + Vite:** UI. Pages (Dashboard, Add, Manage, Analytics) share one list fetched from the API; after every create/update/delete the list is re-fetched from Atlas, so the screen always shows what is really stored.
- **Axios service layer:** all HTTP calls are in `assignmentService.js`; components never build URLs.
- **Deadline logic:** the date is stored as midnight UTC of the chosen day and compared as `YYYY-MM-DD` strings with today's local date, which avoids timezone off-by-one errors. Overdue = pending and before today; Due soon = 0 to 3 days left; Completed = status Completed; otherwise Upcoming.
- **Reliability design:** connect-before-listen, pooled connection, driver auto-reconnect, event monitoring, health endpoint, 503 instead of fake data, idempotent create. Honest limits are in section 4.
- **Security:** credentials only in `backend/.env` (git-ignored), CORS limited to the frontend URL, server-side validation of every field and ObjectId.

## 8. Connection management and monitoring

**Where:** `backend/config/db.js` (connection module) and `backend/server.js` (`/health`).

- **One connection pool, reused everywhere.** `connectDB()` shares a single in-flight attempt, so two callers can never open two pools. After the first connection, the MongoDB driver reconnects on its own and keeps the pool.
- **Backoff:** startup retries as described in section 4.
- **Watchdog (safety net):** if the database stays unreachable for `DB_FORCE_RECONNECT_AFTER_MIN` minutes (default 10), the old client is closed and a fresh connection is made, so there is still only one pool. It does nothing while the connection is healthy.
- **`/health`:** runs the MongoDB `ping` command (read-only, no writes) with a 5 s timeout and caches the result for 5 s. Returns 200 `{"status":"OK", "pingMs": ...}` or 503 with the reason. Point an uptime monitor (e.g. UptimeRobot) at it.
- **Scheduled check:** a ping every `DB_HEALTHCHECK_INTERVAL_HOURS` (default 24) is logged as `Scheduled health check OK/FAILED`. It only makes sense on a host that stays running (your PC, a VPS, an always-on container). On hosts that sleep or run serverless, set it to `0` and use an external uptime monitor instead. This check detects problems; it does not prevent Atlas from pausing an idle free cluster (see the inactivity limit in section 4).
- **Logs** (`[MongoDB] time - STATE`): CONNECTED, RECONNECTING, DISCONNECTED, connection errors, each retry attempt, forced reconnects, scheduled checks.

### Atlas Network Access (IP Access List)
Atlas -> Security -> **Network Access** -> Add IP Address.
- **Local development:** "Add Current IP Address". Re-add it when your IP changes.
- **Temporary workaround only:** `0.0.0.0/0` allows every IP. Use it only briefly while testing, with a strong password, and delete it afterwards.
- **Production:** allow only the trusted static outbound IP(s) of your server (a VPS or cloud VM with a reserved/elastic IP, or a NAT gateway). Many free hosting plans (for example Render or Railway free tiers) do not give a fixed outbound IP; on those you cannot restrict safely. Pick a host with static egress IPs, or use a private connection option such as VPC peering/Private Endpoint on a paid Atlas tier.
- Entries take about a minute to apply. If an IP is missing, connection attempts fail with "Could not connect to any servers".

### Deploying these changes
1. Copy the modified files into your project (list below), keeping the same paths.
2. Add the optional variables from `backend/.env.example` to your real `backend/.env` (or to your host's environment settings). `MONGO_URI` is unchanged.
3. Restart the backend: `npm start` (or redeploy on your host). No new packages are needed, so no `npm install` is required.
4. Open `http://localhost:5000/health` and confirm `"status": "OK"`; check the log for `Scheduled health check enabled` (or set the interval to 0).
5. On a host, set its health-check path to `/health`.
