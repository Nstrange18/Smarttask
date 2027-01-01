# SmartTask — task and project management

SmartTask is a full-stack task management application built by Allen Nwuba to help people organize their activities, manage tasks and track progress.

[Explore the public demo](https://smarttask-nu.vercel.app/) · [Developer portfolio](https://strange-codes.pages.dev/)

## Project overview

- Responsive task management interface with light and dark themes.
- Account signup, login and account-management workflows.
- Create, list, update and delete tasks through an authenticated API.
- Organize day-to-day work through a focused dashboard.
- Check subtasks directly in the list. Set daily, weekly or monthly repeat rules; completing a task schedules its next occurrence with unchecked subtasks.
- Kanban board with Pending, In progress and Completed columns. Drag cards by mouse, touch (press and hold) or keyboard, or use the status menu on each card. Every move can be undone.
- Calendar with a month view and a list for the selected day. Drag a task, including one with no date, onto a day to reschedule it with Undo. Arrow keys move between days.
- Today view groups open past-due and due-today tasks into a focused list with the same completion and Undo controls.

## Screenshots (original release)

<img width="1366" height="768" alt="SmartTask application screenshot 1" src="https://github.com/user-attachments/assets/0cde4394-15df-451e-a653-470ff8903de2" />

<img width="1366" height="768" alt="SmartTask application screenshot 2" src="https://github.com/user-attachments/assets/7b624f35-661e-4619-962f-dae676926d83" />

<img width="1366" height="768" alt="SmartTask application screenshot 3" src="https://github.com/user-attachments/assets/5df78957-0ed6-4859-92e5-6ff04bed6fe6" />

<img width="1366" height="768" alt="SmartTask application screenshot 4" src="https://github.com/user-attachments/assets/de76af58-47ef-4882-a7da-d09f9fd0ef38" />

## Technology and architecture

| Layer | Tools |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS, React Router, Motion, Sonner, Radix UI |
| Forms and requests | React Hook Form, Zod, Axios |
| Backend | Node.js, Express 5 |
| Data and authentication | MongoDB, Mongoose, JWT, bcrypt |
| Media integration | Cloudinary |

```mermaid
flowchart LR
  A[React interface] --> B[Express API]
  B --> C[Authentication middleware]
  C --> D[(MongoDB)]
```

## Run locally

Use a Node.js version compatible with Vite 7 (Node 22.12+ within the 22.x line is a suitable choice).

### Full-stack development on main

From the repository root, start the full app with its own persistent development database:

```sh
npm run setup
npm run dev:local
```

The first launch downloads a MongoDB binary and requires internet access. The launcher uses a loopback-only MongoDB process and stores data in the ignored `server/.smarttask-data/` directory. Keep that directory to preserve local accounts and tasks between runs. This option uses a separate database even if MONGO_URI is configured. It does not copy existing accounts. Use it on a trusted development machine. Stop with Ctrl+C.

If you already have a running MongoDB service or a development Atlas database, use the configured connection instead:

```sh
npm run setup
npm run dev
```

Setup installs both locked dependency sets. Repeat it after dependency changes. The launcher creates an ignored `server/.env.local` once with a random JWT secret, port 5000 and the isolated development database `mongodb://127.0.0.1:27017/smarttask_dev`. It never overwrites this file. For a hosted development database, change MONGO_URI there and restart. Never use production credentials or commit secrets.

Open http://127.0.0.1:5173/ and create a development account. The launcher starts the API first, binds both services to loopback and sets VITE_API_URL for the client. Vite picks up frontend changes. Restart the launcher after server or environment changes. Stop both services with Ctrl+C. Ports 5173 and 5000 must be available unless you change the API port in the local file.

Photo hosting requires a development CLOUDINARY_URL. Without it you can still create accounts, edit names and emails, and manage tasks. Standard standalone API startup from server/ uses `npm start` and reads MONGO_URI, JWT_SECRET and optional CLOUDINARY_URL from its environment or `.env`. GET /api/health reports database readiness.

### Optional sample preview

From client/ run `npm run dev:demo`. Open http://127.0.0.1:5174/ and select Open local demo. Sample data resets on reload. No database or live API is used.
The demo includes categories, tags, subtasks and a weekly repeat example so you can review those interactions without setting up MongoDB.

### History

The [original release](https://github.com/Nstrange18/Smarttask/commit/64d7cce1776afc3c00bc33283a0e4ec9344684a6) remains in the history of main.

### Reuse a previous SmartTask photo configuration

Stop the launcher and run the following from the repository root. Substitute the original server environment file path on your machine.

```powershell
npm run photos:setup -- "C:\Projects\smarttask\server\.env"
npm run dev:local
```

The import reads only the CLOUDINARY_URL setting from the specified file and fills a blank setting in the ignored server/.env.local. Existing credentials are never replaced. Use a standard cloudinary://key:secret@cloud-name URL. The startup message checks the format only. Save a photo and sign back in to check remote access. Local photo uploads use the configured Cloudinary account. Keep secrets out of screenshots, commits and client files.

## Repository structure

- `client/` — React interface, routes, hooks and API integration.
- `server/index.js` — Express entry point and database connection.
- `server/routes/` — authentication and task endpoints.
- `server/models/` — user and task data models.
- `server/middleware/` — request middleware.

## Validation and limitations

SmartTask 2.0 development includes a dedicated regression suite and a shared, theme-aware interaction system. Active development takes place on main.

```sh
# From client/
npm ci
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:demo

# From server/
npm ci
npm test
```

The frontend unit suite covers data normalization, filtering, sorting and literal search. The backend unit suite checks ownership-scoped task operations and input validation using a mocked model. Playwright scenarios use a mock API and isolated browser state; they do not use production accounts or databases. The browser suites do not verify production services.

Repeats create the next dated task when you mark the current one complete. Missed dates advance to the next future occurrence; monthly repeats retain the original day when possible (the 31st uses the last day in shorter months). Undo removes the generated occurrence if it has not been edited. This is a completion-driven schedule, not a background reminder service.

### Shared UI and motion

- `client/src/design-system.css`: semantic light/dark design tokens and CSS motion timings.
- `client/src/lib/motion.js`: centralized spring and card transition presets.
- `client/src/components/ui/`: animated button, Sonner toaster and Radix-based confirmation dialog.
- Respect the user's reduced-motion preference; reserve animated effects for state changes and meaningful feedback.

## Author

Allen Nwuba · [Strange Codes](https://strange-codes.pages.dev/) · [LinkedIn](https://www.linkedin.com/in/allen-nwuba-96941230b/)
