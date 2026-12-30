import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { MongoMemoryServer } from "mongodb-memory-server-core";

export async function startLocalDatabase() {
  const dbPath = fileURLToPath(new URL("./.smarttask-data/", import.meta.url));
  await mkdir(dbPath, { recursive: true, mode: 0o700 });
  console.log("Starting SmartTask's separate local database. The first launch downloads MongoDB.");
  return MongoMemoryServer.create({
    binary: { version: "7.0.24" },
    instance: {
      ip: "127.0.0.1",
      dbPath,
      storageEngine: "wiredTiger",
      args: process.platform === "win32" ? [] : ["--nounixsocket"],
    },
  });
}
