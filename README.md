# SmartTask — task and project management

SmartTask is a full-stack task management application built by Allen Nwuba to help people organize their activities, manage tasks and track progress.

[Explore the public demo](https://smarttask-nu.vercel.app/) · [Developer portfolio](https://strange-codes.pages.dev/)

## Project overview

- Responsive task management interface with light and dark themes.
- Account signup, login and account-management workflows.
- Create, list, update and delete tasks through an authenticated API.
- Organize day-to-day work through a focused dashboard.

## Screenshots

<img width="1366" height="768" alt="SmartTask application screenshot 1" src="https://github.com/user-attachments/assets/0cde4394-15df-451e-a653-470ff8903de2" />

<img width="1366" height="768" alt="SmartTask application screenshot 2" src="https://github.com/user-attachments/assets/7b624f35-661e-4619-962f-dae676926d83" />

<img width="1366" height="768" alt="SmartTask application screenshot 3" src="https://github.com/user-attachments/assets/5df78957-0ed6-4859-92e5-6ff04bed6fe6" />

<img width="1366" height="768" alt="SmartTask application screenshot 4" src="https://github.com/user-attachments/assets/de76af58-47ef-4882-a7da-d09f9fd0ef38" />

## Technology and architecture

| Layer | Tools |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS, React Router |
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

Use a Node.js version compatible with Vite 7 (Node 22.12+ within the 22.x line is a suitable choice) and an isolated MongoDB database.

```sh
git clone https://github.com/Nstrange18/Smarttask.git
cd Smarttask
```

Install and run the backend from the repository root:

```sh
cd server
npm ci
node index.js
```

Create a local `server/.env` before starting the server, with `MONGO_URI` and a strong development-only `JWT_SECRET`. Configure `CLOUDINARY_URL` for an authorized development Cloudinary environment: the current backend initializes this integration during startup, so the variable must be present before launching the API. The API defaults to port 5000. Never commit credentials or use production data for local testing.

In a separate terminal, start the frontend:

```sh
cd client
npm install
npm run dev
```

The server permits the local frontend origin `http://localhost:5173`. Inspect the client's API configuration when connecting to a local backend; ensure requests target the intended development API rather than a deployed instance.

## Repository structure

- `client/` — React interface, routes, hooks and API integration.
- `server/index.js` — Express entry point and database connection.
- `server/routes/` — authentication and task endpoints.
- `server/models/` — user and task data models.
- `server/middleware/` — request middleware.

## Validation and limitations

From `client/`, run `npm run lint` and `npm run build`. The server's current test script is a placeholder, not a passing automated suite. No fresh runtime or deployment test is claimed here.

## Author

Allen Nwuba · [Strange Codes](https://strange-codes.pages.dev/) · [LinkedIn](https://www.linkedin.com/in/allen-nwuba-96941230b/)
