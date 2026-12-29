// Saves a copy of the whole database on this Mac. launchd runs it every day.
//   node scripts/backup.mjs          skips if today's copy exists
//   node scripts/backup.mjs --now    always makes one
// The secret key lives in the macOS Keychain ("game-night-backup"), never in a file.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

const URL_ = process.env.BACKUP_URL ?? "https://isfgsoaymwfywnuglesu.supabase.co";
const DIR = process.env.BACKUP_DIR ?? join(homedir(), "Game Night backups");
const KEEP = 60;
const NAME = /^game-night-\d{4}-\d{2}-\d{2}(-\d{6})?\.json\.gz$/;

const key = () => {
  try {
    return execFileSync("/usr/bin/security", ["find-generic-password", "-s", "game-night-backup", "-w"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    throw new Error("The backup key isn't in the Keychain yet.");
  }
};

async function main() {
  mkdirSync(DIR, { recursive: true, mode: 0o700 });
  chmodSync(DIR, 0o700);
  const stamp = new Date().toLocaleString("sv").replace(" ", "-").replaceAll(":", ""); // local time
  const day = stamp.slice(0, 10);
  const now = process.argv.includes("--now");
  if (!now && readdirSync(DIR).some((f) => NAME.test(f) && f.includes(day))) return console.log("Today's copy already exists.");

  const res = await fetch(`${URL_}/rest/v1/rpc/export_backup`, {
    method: "POST",
    headers: { apikey: process.env.BACKUP_KEY ?? key(), "content-type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`The database answered ${res.status}.`);
  const text = await res.text();
  const data = JSON.parse(text);
  if (data.format !== 1 || !data.users?.length || !Array.isArray(data.tables?.games)) throw new Error("The copy looks incomplete, so it wasn't saved.");

  const file = join(DIR, `game-night-${now ? stamp : day}.json.gz`);
  const tmp = `${file}.part`;
  writeFileSync(tmp, gzipSync(text), { mode: 0o600 });
  if (gunzipSync(readFileSync(tmp)).toString() !== text) throw new Error("The saved copy doesn't match.");
  renameSync(tmp, file);
  // only now that a good new copy exists
  for (const f of readdirSync(DIR).filter((f) => NAME.test(f)).sort().slice(0, -KEEP)) rmSync(join(DIR, f));
  const n = (t) => data.tables[t]?.length ?? 0;
  console.log(`Saved ${file}: ${data.users.length} accounts, ${n("games")} games, ${n("sessions")} played, ${n("payments")} payments.`);
}

main().catch((e) => {
  console.error(new Date().toISOString(), e.message);
  if (!process.env.BACKUP_URL && existsSync("/usr/bin/osascript"))
    try {
      execFileSync("/usr/bin/osascript", ["-e", 'display notification "Today\'s copy was not saved. Ask Claude to check the backup." with title "Game Night backup"']);
    } catch {}
  process.exit(1);
});
