const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtemp, readFile, rm, readdir } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { randomBytes } = require("node:crypto");
const sharp = require("sharp");

test("archive whitelists public fields, caches photos, and preserves the last good version", async t => {
  const { envId, syncPublic } = await import("../scripts/backup/public.mjs");
  const dir = await mkdtemp(join(tmpdir(), "public-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const url = "https://" + envId + ".api.tcloudbasegateway.com/v1/storages/object/sign/frisbee-media/";
  const member = {
    realName: "PRIVATE", displayName: "公开昵称", enrollmentYear: "2025", joinYear: "2026",
    rosterGroup: "club-members", photo: url + "member-avatars/1.jpg?token=PRIVATE",
  };
  const photo = {
    submitterUid: "PRIVATE", caption: "队伍合照", creditName: "摄影", photoDate: "2026-12-12",
    image: url + "gallery-photos/1.jpg?token=PRIVATE",
  };
  const query = action => action === "listMembers" ? [member] : [photo];
  const load = () => sharp({ create: { width: 4, height: 4, channels: 3, background: "red" } })
    .withMetadata().jpeg().toBuffer();
  await syncPublic(dir, { query, load });
  const file = join(dir, "snapshot.json");
  const previous = await readFile(file, "utf8");
  assert.doesNotMatch(previous, /PRIVATE|token|realName|submitterUid|https:/);
  const saved = JSON.parse(previous);
  assert.equal(saved.members[0].displayName, "公开昵称");
  const path = join(dir, "media", saved.photos[0].image.split("/").pop());
  assert.equal((await sharp(await readFile(path)).metadata()).exif, undefined);
  photo.image += "newtoken";
  assert.equal((await syncPublic(dir, { query, load: assert.fail })).changed, false);
  member.status = "pending";
  await assert.rejects(syncPublic(dir, { query, load }), /Unapproved/);
  member.status = "approved";
  photo.image = "https://example.com/gallery-photos/2.jpg";
  await assert.rejects(syncPublic(dir, { query, load }), /media location/);
  photo.image = url + "gallery-photos/2.jpg";
  await assert.rejects(syncPublic(dir, { query, load: () => Buffer.from("invalid") }));
  assert.equal(await readFile(file, "utf8"), previous);
  await syncPublic(dir, { query: () => [] });
  assert.deepEqual(await readdir(join(dir, "media")), []);
});

test("private backups reject modified bytes, wrong keys and switched files", async () => {
  const { seal, open } = await import("../scripts/backup/vault.mjs");
  const key = randomBytes(32);
  const clear = Buffer.from("私人信息");
  const bytes = seal(key, clear, "example");
  assert.deepEqual(open(key, bytes, "example"), clear);
  assert.notDeepEqual(seal(key, clear, "example"), bytes);
  assert.throws(() => open(randomBytes(32), bytes, "example"));
  assert.throws(() => open(key, bytes, "other"));
  bytes[bytes.length - 1] ^= 1;
  assert.throws(() => open(key, bytes, "example"));
});
