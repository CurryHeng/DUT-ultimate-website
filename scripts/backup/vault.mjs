import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { atomic, existing, download, mediaPath } from "./public.mjs";

export function seal(key, data, label) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(label));
  const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
}

export function open(key, bytes, label) {
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(label));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
}

const kinds = ["members", "team_photos", "member_identity_claims", "team_debuts"];
function unwrap({ data, error }) {
  if (error || !Array.isArray(data)) throw new Error("Private data unavailable");
  return data;
}

async function records(client) {
  const rows = [];
  for (const kind of kinds) {
    for (let offset = 0; ; offset += 100) {
      const page = unwrap(await client.rdb().from("frisbee_records")
        .select("kind,id,body,revision").eq("kind", kind).order("id").range(offset, offset + 99));
      rows.push(...page);
      if (page.length < 100) break;
    }
  }
  return rows;
}

function mediaFiles(rows) {
  const files = new Set();
  for (const { body } of rows) {
    for (const path of [body.avatarFileId, body.photoFileId]) {
      if (!path) continue;
      if (!/^(member-avatars|gallery-photos)\/[a-f0-9]{24}\/\d+-[a-f0-9-]+\.(jpg|png|webp)$/.test(path)) {
        throw new Error("Invalid media path");
      }
      files.add(path);
    }
  }
  return files;
}

const mediaName = (key, path) => createHmac("sha256", key).update(path).digest("hex") + ".aes";
const snapshots = async dir => (await readdir(dir)).filter(name => /^\d{4}-[\dT.-]+Z\.aes$/.test(name)).sort();

export async function backupPrivate(dir, key, client) {
  await mkdir(join(dir, "media"), { recursive: true });
  const rows = await records(client);
  const files = mediaFiles(rows);
  const storage = client.storage.from("frisbee-media");
  const last = (await snapshots(dir)).at(-1);
  const before = last && open(key, await readFile(join(dir, last)), last);
  for (const path of files) {
    const file = join(dir, "media", mediaName(key, path));
    const old = await existing(file);
    if (old) {
      open(key, old, path);
      continue;
    }
    const [signed] = unwrap(await storage.createSignedUrls([path], 3600));
    const url = signed.fullSignedURL;
    if (mediaPath(url, path.split("/")[0]) !== path) throw new Error("Wrong media reference");
    const sealed = seal(key, await download(url), path);
    await atomic(file, sealed);
    open(key, await readFile(file), path);
  }
  const bytes = Buffer.from(JSON.stringify({ version: 1, rows }));
  if (!before?.equals(bytes)) {
    const name = new Date().toISOString().replaceAll(":", "-") + ".aes";
    await atomic(join(dir, name), seal(key, bytes, name));
    open(key, await readFile(join(dir, name)), name);
  }
  return { records: rows.length, originals: files.size };
}

// Verification has no plaintext output. Restore writes only into a new local folder.
export async function restore(dir, key, destination, snapshot) {
  const names = await snapshots(dir);
  const name = snapshot || names.at(-1);
  if (!names.includes(name)) throw new Error("Unknown snapshot");
  const data = open(key, await readFile(join(dir, name)), name);
  const { rows } = JSON.parse(data);
  const files = mediaFiles(rows);
  if (destination) await mkdir(destination);
  for (const path of files) {
    const bytes = open(key, await readFile(join(dir, "media", mediaName(key, path))), path);
    if (destination) {
      const parts = path.split("/");
      await mkdir(join(destination, parts[0], parts[1]), { recursive: true });
      await writeFile(join(destination, path), bytes, { flag: "wx" });
    }
  }
  if (destination) await writeFile(join(destination, "records.json"), data, { flag: "wx" });
  return { records: rows.length, originals: files.size };
}
