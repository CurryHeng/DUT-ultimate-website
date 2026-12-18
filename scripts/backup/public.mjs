import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile, rename, readdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import sharp from "sharp";

export const envId = "basketball-d2gqfnno6445cd25f";
export const digest = value => createHash("sha256").update(value).digest("hex");

export async function atomic(path, bytes) {
  const tmp = path + "." + randomBytes(8).toString("hex") + ".tmp";
  await writeFile(tmp, bytes, { flag: "wx" });
  await rename(tmp, path);
}

export async function existing(path) {
  try { return await readFile(path); }
  catch (err) { if (err.code !== "ENOENT") throw err; }
}

async function request(url, options, decode) {
  for (let i = 0; ; i++) {
    try {
      const response = await fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(25000) });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return await decode(response);
    } catch (error) {
      if (i === 2) throw new Error("Archive request failed: " + (error.cause?.code || error.name));
      await sleep(1500 * (i + 1));
    }
  }
}

export function mediaPath(url, folder) {
  const source = new URL(url);
  const prefix = "/v1/storages/object/sign/frisbee-media/";
  if (source.origin !== "https://" + envId + ".api.tcloudbasegateway.com" ||
      !source.pathname.startsWith(prefix + folder + "/") || source.username || source.password) {
    throw new Error("Unexpected media location");
  }
  return source.pathname.slice(prefix.length);
}

export async function download(url) {
  return request(url, {}, async response => {
    let size = 0;
    const chunks = [];
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) throw new Error("Media too large");
      chunks.push(chunk);
    }
    if (!size) throw new Error("Empty media");
    return Buffer.concat(chunks);
  });
}

function field(value, pattern = /\S/) {
  if (typeof value !== "string" || !pattern.test(value)) throw new Error("Invalid public field");
  return value;
}

async function list(action) {
  const result = await request(process.env.VITE_FRISBEE_API, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, visitor: randomBytes(32).toString("hex") }),
  }, response => response.json());
  if (result?.ok !== true || !Array.isArray(result.data)) throw new Error("Unavailable public list");
  return result.data;
}

// Only the two anonymous, approved-only endpoints are allowed here.
export async function syncPublic(dir, { history = false, query = list, load = download } = {}) {
  const [roster, gallery] = await Promise.all([query("listMembers"), query("listPhotos")]);
  const file = join(dir, "snapshot.json");
  const last = await existing(file);
  const previous = last && JSON.parse(last);
  const media = join(dir, "media");
  await mkdir(media, { recursive: true });
  const used = new Set();

  async function picture(url, folder) {
    // Uploads have immutable UUID paths. Signed URL tokens expire hourly.
    const name = digest(mediaPath(url, folder)) + ".webp";
    const target = join(media, name);
    const cached = await existing(target);
    if (!cached?.length) {
      const image = sharp(await load(url), { limitInputPixels: 50000000 });
      const info = await image.metadata();
      if (!["jpeg", "png", "webp"].includes(info.format)) throw new Error("Invalid image");
      // Re-encode without EXIF, including location. Originals stay encrypted locally.
      await atomic(target, await image.rotate().webp({ quality: 94 }).toBuffer());
    }
    used.add(name);
    return "./archive/media/" + name;
  }

  const members = [], photos = [];
  for (const row of [...roster, ...gallery]) {
    if ("status" in row && row.status !== "approved") throw new Error("Unapproved entry");
  }
  const year = /^20\d\d$/;
  for (const row of roster) {
    members.push({
      displayName: field(row.displayName),
      enrollmentYear: field(row.enrollmentYear, year),
      joinYear: field(row.joinYear, year),
      rosterGroup: field(row.rosterGroup, /^(black-ants|club-members)$/),
      teamJoinYear: row.teamJoinYear ? field(row.teamJoinYear, year) : "",
      photo: await picture(row.photo, "member-avatars"),
    });
  }
  for (const row of gallery) {
    photos.push({
      caption: field(row.caption),
      creditName: field(row.creditName),
      photoDate: field(row.photoDate, /^\d{4}-\d\d-\d\d$/),
      image: await picture(row.image, "gallery-photos"),
    });
  }

  const changed = JSON.stringify(previous?.members) !== JSON.stringify(members) ||
    JSON.stringify(previous?.photos) !== JSON.stringify(photos);
  if (changed) {
    const updatedAt = new Date().toISOString();
    const snapshot = JSON.stringify({ updatedAt, members, photos }, null, 2) + "\n";
    if (history) {
      await mkdir(join(dir, "history"), { recursive: true });
      await atomic(join(dir, "history", updatedAt.replaceAll(":", "-") + ".json"), snapshot);
    }
    await atomic(file, snapshot);
  }
  if (!history) {
    for (const name of await readdir(media)) {
      if (/^[0-9a-f]{64}\.webp$/.test(name) && !used.has(name)) await unlink(join(media, name));
    }
  }
  return { members: members.length, photos: photos.length, changed };
}
