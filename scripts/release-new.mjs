import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const repo = "synchronizityx/WarRoom-new";

function quoteWin(arg) {
  if (!/[\s"]/u.test(arg)) return arg;
  return `"${arg.replace(/"/g, '\\"')}"`;
}

function run(command, args, opts = {}) {
  const winCmd = process.platform === "win32" && (command === "npm" || command === "npx");
  const result = spawnSync(
    winCmd ? process.env.ComSpec || "cmd.exe" : command,
    winCmd ? ["/d", "/s", "/c", [command, ...args.map(quoteWin)].join(" ")] : args,
    {
      cwd: opts.cwd || root,
      env: { ...process.env, ...(opts.env || {}) },
      stdio: opts.stdio || "inherit",
      encoding: "utf8",
      shell: false,
    },
  );
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed`);
  }
  return result;
}

function git(args, cwd) {
  return run("git", args, { cwd });
}

const sha = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8", shell: false }).stdout.trim();
if (!sha) throw new Error("Could not read HEAD.");
const short = sha.slice(0, 7);

run("npm", ["run", "typecheck"]);
run("npx", ["vitest", "run"]);
run("npm", ["run", "build"], {
  env: {
    VITE_OFFLINE_ONLY: "1",
    VITE_NEW_BUILD: "1",
    VITE_BUILD_SHA: sha,
  },
});
run("node", ["scripts/check-dist-new.mjs", dist]);
run("node", ["scripts/pack-offline.mjs"], {
  env: {
    VITE_OFFLINE_ONLY: "1",
    VITE_NEW_BUILD: "1",
    VITE_BUILD_SHA: sha,
  },
});

const work = fs.mkdtempSync(path.join(os.tmpdir(), "warroom-new-"));
const cloned = spawnSync("git", ["clone", "--depth", "1", "--branch", "gh-pages", `https://github.com/${repo}.git`, work], {
  cwd: root,
  encoding: "utf8",
  shell: false,
});
if (cloned.status !== 0) {
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  git(["init"], work);
  git(["checkout", "--orphan", "gh-pages"], work);
  git(["remote", "add", "origin", `https://github.com/${repo}.git`], work);
}

for (const name of fs.readdirSync(work)) {
  if (name === ".git") continue;
  fs.rmSync(path.join(work, name), { recursive: true, force: true });
}
fs.cpSync(dist, work, { recursive: true });
fs.writeFileSync(path.join(work, ".nojekyll"), "");

git(["add", "-A"], work);
const status = spawnSync("git", ["status", "--porcelain"], { cwd: work, encoding: "utf8", shell: false }).stdout.trim();
if (!status) {
  console.log(`WarRoom-new already matches ${short}`);
  process.exit(0);
}

git(["-c", "user.name=synchronizityx", "-c", "user.email=251956132+synchronizityx@users.noreply.github.com", "commit", "-m", `Publish offline build ${short}`], work);
git(["push", "origin", "HEAD:gh-pages"], work);
console.log(`Pushed ${short} to https://${repo.replace("/", ".github.io/")}/`);
