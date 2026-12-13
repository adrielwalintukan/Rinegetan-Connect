import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const root = resolve(import.meta.dirname, "..");
const read = (file) => readFileSync(resolve(root, file), "utf8");

// Regression: pushes waited for the daily cron (published 18.14 WITA, sent 06.02 WITA next morning).
// Every Staff route that can publish must hand the outbox to the sender as soon as it succeeds.
for (const file of ["src/app/api/staff/content/save/route.ts", "src/app/api/staff/content/status/route.ts", "src/app/api/staff/courses/route.ts"]) {
  test(`${file} sends pending notifications right after a save`, () => {
    const source = read(file);
    assert.match(source, /import \{ after \} from "next\/server"/);
    assert.match(source, /after\(sendPendingNotifications\)/);
  });
}

test("the after-save sender never breaks the save and never logs details", () => {
  const source = read("src/lib/notifications/dispatch.ts");
  assert.match(source, /export async function sendPendingNotifications\(\)/);
  assert.match(source, /catch \{/, "a push failure must not surface as a failed save");
  assert.doesNotMatch(source, /console\.\w+\([^)]*(endpoint|title|error\))/);
});
