import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { PUBLIC_SITE_URL } from "./site-urls.mjs";

const endpoint = new URL(process.env.VITE_FRISBEE_API);
const origin = new URL(PUBLIC_SITE_URL).origin;
const visitor = randomBytes(32).toString("hex");

async function check(action) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ action, visitor, payload: {} }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok || response.headers.get("access-control-allow-origin") !== origin) {
    throw new Error(`${action} failed HTTP or CORS check (${response.status})`);
  }
  const result = await response.json();
  if (action === "listPending") {
    if (result.ok !== false || result.error?.code !== "FORBIDDEN") {
      throw new Error("Expected admin-only queue to reject guests");
    }
  } else if (!result.ok || !Array.isArray(result.data)) {
    throw new Error(`${action} did not return a public list`);
  }
}

for (const action of ["listMembers", "listPhotos", "listPending"]) {
  for (let attempt = 1; ; attempt++) {
    try {
      await check(action);
      console.log(`${action} OK`);
      break;
    } catch (error) {
      if (attempt === 4) throw error;
      await sleep(attempt * 3000);
    }
  }
}
