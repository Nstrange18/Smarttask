import { photoConfigValid } from "./server/local-photos.mjs";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

if (!existsSync("client/node_modules/vite/bin/vite.js") || !existsSync("server/node_modules/express")) {
  console.error("Run npm run setup once from the SmartTask repository root.");
  process.exit(1);
}

// Keep local development separate from any deployment settings in server/.env.
const path = "server/.env.local";
if (!existsSync(path)) {
  writeFileSync(path, [
    "MONGO_URI=mongodb://127.0.0.1:27017/smarttask_dev",
    "JWT_SECRET=" + randomBytes(48).toString("hex"),
    "CLOUDINARY_URL=",
    "PORT=5000", "",
  ].join("\n"), { flag: "wx", mode: 0o600 });
  console.log("Created server/.env.local for development.");
}
const settings = parseEnv(readFileSync(path, "utf8"));
const photoURL = settings.CLOUDINARY_URL || process.env.CLOUDINARY_URL || "";
const photosConfigured = photoConfigValid(photoURL);
console.log(photosConfigured
  ? "[photos] Cloudinary settings loaded. Upload access has not been verified."
  : photoURL ? "[photos] Invalid CLOUDINARY_URL. Check server/.env.local."
    : "[photos] Uploads disabled. Run npm run photos:setup with your original .env path.");
const localDB = process.argv.includes("--local-db");
if ((!localDB && !settings.MONGO_URI) || !settings.JWT_SECRET) {
  console.error("Set MONGO_URI and JWT_SECRET in server/.env.local.");
  process.exit(1);
}
const port = Number(settings.PORT || 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid API port");
let database;
if (localDB) {
  if (!existsSync("server/node_modules/mongodb-memory-server-core")) {
    console.error("Run npm run setup to install local database support.");
    process.exit(1);
  }
  const { startLocalDatabase } = await import("./server/local-database.mjs");
  try {
    database = await startLocalDatabase();
    settings.MONGO_URI = database.getUri("smarttask_dev");
  } catch (error) {
    console.error("Could not start local MongoDB. Check the download connection, available disk space and other running SmartTask sessions.");
    console.error(error.message);
    process.exit(1);
  }
}
const api = spawn(process.execPath, ["index.js"], {
  cwd: "server", stdio: ["inherit", "inherit", "inherit", "ipc"],
  env: { ...process.env, ...settings, PORT: String(port), CLOUDINARY_URL: photosConfigured ? photoURL : "",
    DOTENV_CONFIG_PATH: ".env.local", SMARTTASK_LOCAL: "1", NODE_ENV: "development" },
});
let ui;
let stopping = false;
async function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  if (ui && ui.exitCode === null) ui.kill();
  if (api.exitCode === null) api.kill();
  if (database) await database.stop({ doCleanup: false });
}
api.once("message", message => {
  if (message !== "ready" || stopping) return;
  ui = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "5173", "--strictPort"], {
    cwd: "client", stdio: "inherit",
    env: { ...process.env, NODE_ENV: "development", VITE_API_URL: "http://127.0.0.1:" + port + "/api" },
  });
  ui.once("exit", code => stop(code ?? 1));
});
api.once("exit", code => stop(code ?? 1));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
