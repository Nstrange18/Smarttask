# SmartTask — task and project management

SmartTask is a full-stack task management application built by Allen Nwuba to help people organize their activities, manage tasks and track progress.

[Explore the public demo](https://smarttask-nu.vercel.app/) · [Developer portfolio](https://strange-codes.pages.dev/)

## Project overview

- Responsive task management interface with light and dark themes.
- Account signup, login and account-management workflows.
- Create, list, update and delete tasks through an authenticated API.
- Organize day-to-day work through a focused dashboard.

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

### Fast UI preview (no server, database, account or API keys)

From this branch’s repository root:

```sh
cd client
npm ci
npm run dev:demo
```

Open http://127.0.0.1:5174/ and choose **Open local demo**. Sample tasks are held in memory and reset on reload. This mode is restricted to Vite development and does not contact the API. If port 5174 is already in use, stop that process first.

### Full-stack development

Use an isolated development MongoDB database.

```sh
git clone https://github.com/Nstrange18/Smarttask.git
cd Smarttask
```

Install and run the backend from the repository root:

```sh
cd server
npm ci
npm run dev
```

Create a local `server/.env` before starting the server, with `MONGO_URI` and a strong development-only `JWT_SECRET`. Configure `CLOUDINARY_URL` for an authorized development Cloudinary environment: the current backend initializes this integration during startup, so the variable must be present before launching the API. The API defaults to port 5000. Never commit credentials or use production data for local testing.

In a separate terminal, start the frontend:

```sh
cd client
npm ci
npm run dev
```

Create `client/.env.local` before starting Vite with `VITE_API_URL=http://localhost:5000/api` to ensure requests use the development API. The server permits local frontend origins on ports 5173 and 5174 (localhost and 127.0.0.1). The public landing page is at `/`; authenticated workspace routes start at `/dashboard`. Always open the local URL printed by Vite.

## Repository structure

- `client/` — React interface, routes, hooks and API integration.
- `server/index.js` — Express entry point and database connection.
- `server/routes/` — authentication and task endpoints.
- `server/models/` — user and task data models.
- `server/middleware/` — request middleware.

## Validation and limitations

SmartTask 2.0 development includes a dedicated regression suite and a shared, theme-aware interaction system. These changes are on development branches; the production demo may not reflect them.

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

The frontend unit suite covers data normalization, filtering, sorting and literal search. The backend unit suite checks ownership-scoped task operations and input validation using a mocked model. Playwright scenarios use a mock API and isolated browser state; they do not use production accounts or databases. A real API/database integration run and production deployment remain separate verification steps.

### Shared UI and motion

- `client/src/design-system.css`: semantic light/dark design tokens and CSS motion timings.
- `client/src/lib/motion.js`: centralized spring and card transition presets.
- `client/src/components/ui/`: animated button, Sonner toaster and Radix-based confirmation dialog.
- Respect the user's reduced-motion preference; reserve animated effects for state changes and meaningful feedback.

## Author

Allen Nwuba · [Strange Codes](https://strange-codes.pages.dev/) · [LinkedIn](https://www.linkedin.com/in/allen-nwuba-96941230b/)
