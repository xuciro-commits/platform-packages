import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

const repoScripts = resolve(new URL(".", import.meta.url).pathname);
const installScript = join(repoScripts, "install-pkg.sh");
const packagesScript = join(repoScripts, "packages.mjs");

function sha256Hex(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function makeFakeGh(binDir, stateDir) {
  const ghPath = join(binDir, "gh");
  const script = `#!/usr/bin/env node
import { appendFileSync, copyFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

const stateDir = ${JSON.stringify(stateDir)};
const args = process.argv.slice(2);
appendFileSync(join(stateDir, "gh-calls.log"), JSON.stringify(args) + "\\n");

if (args[0] === "release" && args[1] === "view") {
  const tag = args[2];
  const meta = JSON.parse(readFileSync(join(stateDir, "releases.json"), "utf8"))[tag];
  if (!meta) process.exit(1);
  for (const name of Object.keys(meta)) console.log(name);
  process.exit(0);
}

if (args[0] === "release" && args[1] === "download") {
  const tag = args[2];
  const meta = JSON.parse(readFileSync(join(stateDir, "releases.json"), "utf8"))[tag];
  if (!meta) process.exit(1);
  const patterns = [];
  let dir = process.cwd();
  let toStdout = false;
  for (let i = 3; i < args.length; i++) {
    if (args[i] === "--pattern") patterns.push(args[++i]);
    else if (args[i] === "--dir") dir = args[++i];
    else if (args[i] === "--output" && args[i + 1] === "-") { toStdout = true; i++; }
    else if (args[i] === "--repo") i++;
  }
  for (const pat of patterns) {
    if (!(pat in meta)) process.exit(1);
    if (toStdout) process.stdout.write(readFileSync(meta[pat], "utf8"));
    else copyFileSync(meta[pat], join(dir, pat));
  }
  process.exit(0);
}
process.exit(2);
`;
  writeFileSync(ghPath, script);
  chmodSync(ghPath, 0o755);
}

function ghCalls(stateDir) {
  const log = join(stateDir, "gh-calls.log");
  if (!existsSync(log)) return [];
  return readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

function resetGhCalls(stateDir) {
  rmSync(join(stateDir, "gh-calls.log"), { force: true });
}

test("install-pkg.sh keeps only the single active release binary in rolling cache", () => {
  const work = mkdtempSync(join(tmpdir(), "pkg-install-test-"));
  try {
    const binDir = join(work, "bin");
    const stateDir = join(work, "state");
    const cacheDir = join(work, "cache");
    const assetsDir = join(work, "assets");
    mkdirSync(binDir, { recursive: true });
    mkdirSync(stateDir, { recursive: true });
    mkdirSync(assetsDir, { recursive: true });
    makeFakeGh(binDir, stateDir);

    const unameS = execFileSync("uname", ["-s"], { encoding: "utf8" }).trim();
    const unameM = execFileSync("uname", ["-m"], { encoding: "utf8" }).trim();
    const assetName = unameS === "Darwin"
      ? (unameM === "arm64" ? "pkg-darwin-arm64" : "pkg-darwin-amd64")
      : (unameM === "aarch64" || unameM === "arm64" ? "pkg-linux-arm64" : "pkg-linux-amd64");

    const v1Bin = join(assetsDir, "v0.3.3-" + assetName);
    const v1Sums = join(assetsDir, "v0.3.3-SHA256SUMS");
    writeFileSync(v1Bin, "#!/bin/sh\necho v0.3.3\n");
    writeFileSync(v1Sums, `${sha256Hex(readFileSync(v1Bin))}  ${assetName}\n`);

    const v2Bin = join(assetsDir, "v0.3.4-" + assetName);
    const v2Sums = join(assetsDir, "v0.3.4-SHA256SUMS");
    writeFileSync(v2Bin, "#!/bin/sh\necho v0.3.4\n");
    writeFileSync(v2Sums, `${sha256Hex(readFileSync(v2Bin))}  ${assetName}\n`);

    const badBin = join(assetsDir, "v0.3.5-" + assetName);
    const badSums = join(assetsDir, "v0.3.5-SHA256SUMS");
    writeFileSync(badBin, "#!/bin/sh\necho tampered\n");
    writeFileSync(badSums, `${"0".repeat(64)}  ${assetName}\n`);

    writeFileSync(join(stateDir, "releases.json"), JSON.stringify({
      "v0.3.3": { [assetName]: v1Bin, SHA256SUMS: v1Sums },
      "v0.3.4": { [assetName]: v2Bin, SHA256SUMS: v2Sums },
      "v0.3.5": { [assetName]: badBin, SHA256SUMS: badSums },
    }));

    const env = { ...process.env, PATH: `${binDir}:${process.env.PATH}`, PLATFORM_PKG_CACHE_DIR: cacheDir };
    const out = join(work, "out-pkg");

    writeFileSync(join(work, "platform.lock"), "v0.3.3\n");
    execFileSync("bash", [installScript, out], { cwd: work, env });
    assert.equal(ghCalls(stateDir).length, 1);
    assert.deepEqual(readdirSync(join(cacheDir, "pkg")), ["v0.3.3"]);

    resetGhCalls(stateDir);
    rmSync(out, { force: true });
    const warmOut = execFileSync("bash", [installScript, out], { cwd: work, env, encoding: "utf8" });
    assert.match(warmOut, /cached platform release v0\.3\.3/);
    assert.equal(ghCalls(stateDir).length, 0);

    writeFileSync(join(work, "platform.lock"), "v0.3.4\n");
    execFileSync("bash", [installScript, out], { cwd: work, env });
    assert.equal(ghCalls(stateDir).length, 1);
    assert.deepEqual(readdirSync(join(cacheDir, "pkg")), ["v0.3.4"]);

    writeFileSync(join(work, "platform.lock"), "v0.3.5\n");
    assert.throws(() => execFileSync("bash", [installScript, out], { cwd: work, env, stdio: "pipe" }));
    assert.deepEqual(readdirSync(join(cacheDir, "pkg")), ["v0.3.4"]);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("packages.mjs rolling single-slot baseline cache and pending detection", () => {
  const work = mkdtempSync(join(tmpdir(), "packages-baseline-test-"));
  try {
    const binDir = join(work, "bin");
    const stateDir = join(work, "state");
    const cacheDir = join(work, "cache");
    const repoDir = join(work, "repo");
    const remoteAssets = join(work, "remote");
    mkdirSync(binDir, { recursive: true });
    mkdirSync(stateDir, { recursive: true });
    mkdirSync(join(repoDir, "packages", "crm", "locales"), { recursive: true });
    mkdirSync(join(repoDir, "packages", "obsolete", "locales"), { recursive: true });
    mkdirSync(remoteAssets, { recursive: true });
    makeFakeGh(binDir, stateDir);

    writeFileSync(join(repoDir, "platform.lock"), "v0.3.3\n");
    for (const [name, ver] of [["crm", "0.3.7"], ["obsolete", "0.1.0"]]) {
      const pdir = join(repoDir, "packages", name);
      writeFileSync(join(pdir, "package.yaml"), `id: ${name}\nversion: ${ver}\nartifact: ${name}.json\n`);
      writeFileSync(join(pdir, "README.md"), "# pkg\n");
      writeFileSync(join(pdir, "LICENSE"), "MIT\n");
      writeFileSync(join(pdir, "CHANGELOG.md"), `## ${ver}\n\n- init\n`);
      writeFileSync(join(pdir, "locales", "zh-CN.yaml"), "title: 测试\n");
    }

    execFileSync("git", ["init"], { cwd: repoDir, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "ci@example.com"], { cwd: repoDir });
    execFileSync("git", ["config", "user.name", "CI"], { cwd: repoDir });
    execFileSync("git", ["add", "."], { cwd: repoDir });
    execFileSync("git", ["commit", "-m", "init"], { cwd: repoDir, stdio: "ignore" });
    execFileSync("git", ["tag", "crm/v0.3.6"], { cwd: repoDir });
    execFileSync("git", ["tag", "obsolete/v0.1.0"], { cwd: repoDir });

    const crmV36 = join(remoteAssets, "crm-0.3.6.json");
    const crmV36Sums = join(remoteAssets, "crm-0.3.6.SHA256SUMS");
    writeFileSync(crmV36, JSON.stringify({ id: "crm", version: "0.3.6" }));
    writeFileSync(crmV36Sums, `${sha256Hex(readFileSync(crmV36))}  crm.json\n`);

    const obsV10 = join(remoteAssets, "obsolete-0.1.0.json");
    const obsV10Sums = join(remoteAssets, "obsolete-0.1.0.SHA256SUMS");
    writeFileSync(obsV10, JSON.stringify({ id: "obsolete", version: "0.1.0" }));
    writeFileSync(obsV10Sums, `${sha256Hex(readFileSync(obsV10))}  obsolete.json\n`);

    writeFileSync(join(stateDir, "releases.json"), JSON.stringify({
      "crm/v0.3.6": { "crm.json": crmV36, SHA256SUMS: crmV36Sums },
      "obsolete/v0.1.0": { "obsolete.json": obsV10, SHA256SUMS: obsV10Sums },
    }));

    const env = {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      PLATFORM_PKG_CACHE_DIR: cacheDir,
      PLATFORM_PACKAGES_ROOT: repoDir,
    };

    const pendingOut = execFileSync("node", [packagesScript, "pending"], { env, encoding: "utf8" }).trim();
    assert.equal(pendingOut, "crm/v0.3.7\tcrm");
    assert.equal(ghCalls(stateDir).length, 0);

    execFileSync("node", [packagesScript, "download"], { env });
    assert.ok(ghCalls(stateDir).length > 0);
    assert.equal(readFileSync(join(repoDir, "packages", "crm.json"), "utf8"), readFileSync(crmV36, "utf8"));
    assert.deepEqual(readdirSync(join(cacheDir, "baselines")).sort(), ["crm", "obsolete"]);
    assert.deepEqual(readdirSync(join(cacheDir, "baselines", "crm")).sort(), ["crm.json", "meta.json"]);

    resetGhCalls(stateDir);
    rmSync(join(repoDir, "packages", "crm.json"), { force: true });
    const cachedOut = execFileSync("node", [packagesScript, "download"], { env, encoding: "utf8" });
    assert.match(cachedOut, /crm: cached baseline crm\/v0\.3\.6/);
    assert.equal(ghCalls(stateDir).length, 0);
    assert.equal(readFileSync(join(repoDir, "packages", "crm.json"), "utf8"), readFileSync(crmV36, "utf8"));

    writeFileSync(join(cacheDir, "baselines", "crm", "crm.json"), "corrupted");
    execFileSync("node", [packagesScript, "download", "crm"], { env });
    assert.ok(ghCalls(stateDir).length > 0);
    assert.equal(readFileSync(join(repoDir, "packages", "crm.json"), "utf8"), readFileSync(crmV36, "utf8"));

    resetGhCalls(stateDir);
    const crmV37Built = join(work, "dist-crm-0.3.7.json");
    writeFileSync(crmV37Built, JSON.stringify({ id: "crm", version: "0.3.7" }));
    execFileSync("git", ["tag", "crm/v0.3.7"], { cwd: repoDir });
    execFileSync("node", [packagesScript, "cache-baseline", "--tag=crm/v0.3.7", `--artifact=${crmV37Built}`, "crm"], { env });
    assert.deepEqual(readdirSync(join(cacheDir, "baselines", "crm")).sort(), ["crm.json", "meta.json"]);
    assert.equal(JSON.parse(readFileSync(join(cacheDir, "baselines", "crm", "meta.json"), "utf8")).tag, "crm/v0.3.7");

    const pendingAfterTag = execFileSync("node", [packagesScript, "pending"], { env, encoding: "utf8" }).trim();
    assert.equal(pendingAfterTag, "");

    rmSync(join(repoDir, "packages", "obsolete"), { recursive: true, force: true });
    rmSync(join(repoDir, "packages", "crm.json"), { force: true });
    execFileSync("node", [packagesScript, "download"], { env });
    assert.equal(ghCalls(stateDir).length, 0);
    assert.equal(readFileSync(join(repoDir, "packages", "crm.json"), "utf8"), readFileSync(crmV37Built, "utf8"));
    assert.deepEqual(readdirSync(join(cacheDir, "baselines")), ["crm"]);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
