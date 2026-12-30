import { readFileSync, writeFileSync, lstatSync } from "node:fs";
import { parseEnv } from "node:util";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function photoConfigValid(value) {
  if (!value || !/^cloudinary:\/\/[^\s"'@:/?#]+:[^\s"'@:/?#]+@[a-zA-Z0-9_-]+\/?$/.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.username && url.password && url.hostname);
  } catch { return false; }
}

export function importPhotos(source, target = "server/.env.local") {
  if (!lstatSync(target).isFile()) throw new Error("Expected a regular local settings file.");
  const original = readFileSync(target, "utf8");
  const settings = parseEnv(original);
  if (settings.CLOUDINARY_URL) {
    return photoConfigValid(settings.CLOUDINARY_URL)
      ? "Local Cloudinary settings already exist. Nothing was overwritten."
      : "Local CLOUDINARY_URL is invalid. Correct it in server/.env.local before restarting.";
  }
  const value = parseEnv(readFileSync(source, "utf8")).CLOUDINARY_URL;
  if (!photoConfigValid(value)) throw new Error("Missing or invalid source.");
  const line = /^([ \t]*(?:export[ \t]+)?CLOUDINARY_URL[ \t]*=[ \t]*)(?:""|'')?[ \t]*(?:#[^\r\n]*)?(?=\r?$)/gm;
  const matches = [...original.matchAll(line)];
  if (matches.length > 1 || (settings.CLOUDINARY_URL !== undefined && !matches.length)) throw new Error("Ambiguous entry.");
  const entry = 'CLOUDINARY_URL="' + value + '"';
  const next = matches.length ? original.replace(line, () => entry) : original + "\n" + entry + "\n";
  const result = parseEnv(next);
  if (result.CLOUDINARY_URL !== value || Object.keys(settings).some(key => key !== "CLOUDINARY_URL" && result[key] !== settings[key])) {
    throw new Error("Could not safely update settings.");
  }
  writeFileSync(target, next, { encoding: "utf8", mode: 0o600 });
  return "Cloudinary setting imported. Restart SmartTask and save a profile photo to verify access.";
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const message = importPhotos(process.argv[2] || "server/.env");
    console.log(message);
    if (message.includes("invalid")) process.exitCode = 1;
  } catch {
    console.error("Could not import Cloudinary. Check the source .env path and CLOUDINARY_URL, or set it directly in server/.env.local. Never share the secret.");
    process.exitCode = 1;
  }
}
