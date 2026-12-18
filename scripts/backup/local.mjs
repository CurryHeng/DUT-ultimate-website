import { join } from "node:path";
import { atomic, syncPublic, envId } from "./public.mjs";
import { backupPrivate, restore } from "./vault.mjs";
import cloudbase from "@cloudbase/node-sdk";

async function run() {
  const [root, mode, destination, snapshot] = process.argv.slice(2);
  const dir = join(root, "private");
  const key = Buffer.from(process.env.ARCHIVE_KEY, "base64");
  delete process.env.ARCHIVE_KEY;
  if (key.length !== 32) throw new Error("Invalid key");
  if (mode === "Verify" || mode === "Restore") {
    console.log(await restore(dir, key, mode === "Restore" ? destination : undefined, snapshot));
    return 0;
  }
  if (mode !== "Backup") throw new Error("Unknown mode");
  const result = { checkedAt: new Date().toISOString() };
  try {
    const client = cloudbase.init({ env: envId, accessKey: process.env.CB_ACCESS });
    delete process.env.CB_ACCESS;
    result.private = await backupPrivate(dir, key, client);
  } catch (err) {
    console.error("Private backup failed", err.name, err.code || err.message?.match(/^(Invalid media path|Private data unavailable|Wrong media reference)$/)?.[0] || "");
  }
  try {
    result.public = await syncPublic(join(root, "public", "archive"), { history: true });
  } catch (err) {
    console.error("Public backup failed", err.name);
  }
  result.ok = Boolean(result.private && result.public);
  await atomic(join(root, "status.json"), JSON.stringify(result, null, 2));
  console.log(result);
  return result.ok ? 0 : 1;
}

run().then(code => process.exit(code)).catch(() => {
  console.error("Failed. Check the key, backup integrity and output folder.");
  process.exit(1);
});
