import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import { importPhotos, photoConfigValid } from "../local-photos.mjs";

const value = "cloudinary://123:fake_Test-123@sample";
test("imports only Cloudinary, preserving Windows settings and keeping secrets out of output", t => {
  const dir = mkdtempSync(join(tmpdir(), "photos test "));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const source = join(dir, "old.env");
  const target = join(dir, "local.env");
  const base = "MONGO_URI=mine\r\nJWT_SECRET=local\r\nCLOUDINARY_URL=\r\nPORT=5000\r\n";
  writeFileSync(source, 'MONGO_URI=other\nJWT_SECRET=other\nCLOUDINARY_URL="' + value + '"');
  writeFileSync(target, base);
  assert.ok(!importPhotos(source, target).includes(value));
  assert.deepEqual(parseEnv(readFileSync(target, "utf8")), { ...parseEnv(base), CLOUDINARY_URL: value });
  const saved = readFileSync(target, "utf8");
  writeFileSync(source, "CLOUDINARY_URL=invalid");
  importPhotos(source, target);
  assert.equal(readFileSync(target, "utf8"), saved);
  writeFileSync(target, base);
  assert.throws(() => importPhotos(source, target));
  assert.equal(readFileSync(target, "utf8"), base);
});
test("missing or malformed settings are rejected", () => {
  for (const item of ["", "https://key:secret@host", "cloudinary://key@host", value + "\nOTHER=x"]) assert.equal(photoConfigValid(item), false);
});
test("the installed SDK reads the imported URL without a network call", () => {
  const script = 'import {photosEnabled} from "./config/cloudinary.js";process.exit(photosEnabled ? 0 : 1)';
  const check = spawnSync(process.execPath, ["--input-type=module","-e",script], {
    cwd: fileURLToPath(new URL("../", import.meta.url)), env: { ...process.env, CLOUDINARY_URL:value },
  });
  assert.equal(check.status, 0);
});
