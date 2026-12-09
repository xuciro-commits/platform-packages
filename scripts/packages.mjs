#!/usr/bin/env node
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const root = resolve(process.env.PLATFORM_PACKAGES_ROOT || new URL("..", import.meta.url).pathname);
const packagesDir = join(root, "packages");
const catalogFile = join(root, "catalog.json");
const appearanceFile = join(root, "catalog-appearance.json");
const catalogTitle = "Platform packages";
const releaseURL = "https://github.com/xuciro-commits/platform-packages/releases/download/{id}/v{version}/";

function baselinesDir() {
  const base = process.env.PLATFORM_PKG_CACHE_DIR || join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "platform-packages");
  return join(base, "baselines");
}

function baselineSlot(id) {
  return join(baselinesDir(), encodeURIComponent(id));
}

function readCachedBaseline(p, tag) {
  const slot = baselineSlot(p.id);
  const metaFile = join(slot, "meta.json");
  const cachedFile = join(slot, p.artifact);
  if (!existsSync(metaFile) || !existsSync(cachedFile)) return null;
  try {
    const meta = JSON.parse(readFileSync(metaFile, "utf8"));
    if (meta.tag !== tag || meta.artifact !== p.artifact || !/^[0-9a-f]{64}$/.test(meta.sha256)) return null;
    if (sha256(cachedFile) !== meta.sha256) return null;
    return { cachedFile, sha256: meta.sha256 };
  } catch {
    return null;
  }
}

function writeCachedBaseline(p, tag, sourceFile, digest = sha256(sourceFile)) {
  const dir = baselinesDir();
  mkdirSync(dir, { recursive: true });
  const stage = mkdtempSync(join(dir, ".tmp-"));
  try {
    copyFileSync(sourceFile, join(stage, p.artifact));
    writeFileSync(join(stage, "meta.json"), JSON.stringify({ tag, artifact: p.artifact, sha256: digest }, null, 2) + "\n");
    const slot = baselineSlot(p.id);
    rmSync(slot, { recursive: true, force: true });
    renameSync(stage, slot);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

function pruneBaselineSlots(activeIds) {
  const dir = baselinesDir();
  if (!existsSync(dir)) return;
  const keep = new Set(activeIds.map((id) => encodeURIComponent(id)));
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith(".tmp-") || !keep.has(entry)) {
      rmSync(join(dir, entry), { recursive: true, force: true });
    }
  }
}

function manifest(dir) {
  const fields = {};
  const raw = readFileSync(join(dir, "package.yaml"), "utf8");
  for (const line of raw.split("\n")) {
    const match = line.match(/^(id|version|artifact):\s*"?([^"\s]+)"?\s*$/);
    if (match) fields[match[1]] = match[2];
  }
  if (!fields.id || !fields.version) throw new Error(`${dir}/package.yaml: id and version are required`);
  fields.fixtureOnly = /^    app: fixtures\s*$/m.test(raw) || /^  source: \{[^\n]*\bapp: fixtures(?:,|\s*\})/m.test(raw);
  if (fields.fixtureOnly && !/^  stage: test\s*$/m.test(raw)) throw new Error(dir + ": acceptance source must remain stage test");
  return fields;
}

function packages(only) {
  if (!existsSync(packagesDir)) return [];
  if (existsSync(join(root, "fixtures", "platform"))) throw new Error("Obsolete duplicate package root");
  const list = readdirSync(packagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(packagesDir, entry.name, "package.yaml")))
    .map((entry) => ({ dir: join(packagesDir, entry.name), name: entry.name, ...manifest(join(packagesDir, entry.name)) }))
    ;
  if (new Set(list.map(p => p.id)).size !== list.length) throw new Error("Duplicate package ID");
  return list.filter((p) => !only.length || only.includes(p.name) || only.includes(p.id));
}

function run(command, args, options = {}) {
  return execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], ...options });
}

async function runAsync(command, args, options = {}) {
  const { stdout } = await execFileAsync(command, args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, ...options });
  return stdout;
}

function compareVersions(a, b) {
  const parse = (v) => v.split(/[.+-]/).map((part) => (/^\d+$/.test(part) ? Number(part) : part));
  const x = parse(a), y = parse(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (x[i] === y[i]) continue;
    if (x[i] === undefined) return -1;
    if (y[i] === undefined) return 1;
    return typeof x[i] === "number" && typeof y[i] === "number" ? x[i] - y[i] : String(x[i]).localeCompare(String(y[i]));
  }
  return 0;
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function pinsRelease() {
  return /^v\d/.test(readFileSync(join(root, "platform.lock"), "utf8").trim());
}

function released(entry) {
  return run("git", ["tag", "--list", `${entry.id}/v${entry.version}`], { cwd: root }).trim() !== "";
}

function writeCatalog(list, out) {
  const history = existsSync(appearanceFile) ? appearanceFile : catalogFile;
  const previous = existsSync(history) ? JSON.parse(readFileSync(history, "utf8")).packages : [];
  run(pkg, ["catalog", "-o", out, "-title", catalogTitle, "-url", releaseURL, ...list.map((p) => p.dir)]);
  const doc = JSON.parse(readFileSync(out, "utf8"));
  const merged = new Map();
  const historical = new Map(previous.map(entry => [`${entry.id}@${entry.version}`, entry]));
  const sources = new Map(list.map(p => [p.id, p]));
  const add = (entry) => {
    const key = `${entry.id}@${entry.version}`;
    if (!merged.has(key)) merged.set(key, entry);
  };
  for (const entry of doc.packages) {
    const zh = entry.locales?.["zh-CN"];
    if (!zh?.title || (entry.description && !zh?.description)) {
      problems.push(`${entry.id}@${entry.version}: catalog entry is missing zh-CN title or description in locales`);
    }
    if (pinsRelease() || released(entry)) {
      const prior = historical.get(`${entry.id}@${entry.version}`)?.listing;
      const source = sources.get(entry.id);
      const cover = entry.listing?.cover || prior?.cover || (source && existsSync(join(source.dir, "assets", "cover.avif")) ? `packages/${source.name}/assets/cover.avif` : undefined);
      const icon = entry.listing?.icon || prior?.icon;
      if (icon || cover) {
        entry.listing ??= {};
        if (icon) entry.listing.icon = icon;
        if (cover) entry.listing.cover = cover;
      }
      add(entry);
    }
  }
  for (const item of previous) {
    if (released(item)) add(item);
  }
  // Marketplace art belongs to the package identity, not to an immutable runtime version.
  for (const entry of merged.values()) {
    const source = sources.get(entry.id);
    if (source && existsSync(join(source.dir, "assets", "cover.avif"))) {
      entry.listing ??= {};
      entry.listing.cover = `packages/${source.name}/assets/cover.avif`;
    }
  }
  doc.packages = [...merged.values()].sort((a, b) =>
    a.id !== b.id ? a.id.localeCompare(b.id) : compareVersions(b.version, a.version),
  );
  writeFileSync(out, JSON.stringify(doc, null, 2) + "\n");
}

function sameJSON(a, b) {
  return JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b));
}

function changelogSection(p) {
  const text = readFileSync(join(p.dir, "CHANGELOG.md"), "utf8");
  const start = text.search(new RegExp(`^## ${p.version.replaceAll(".", "\\.")}(\\s|$)`, "m"));
  if (start < 0) return "";
  const rest = text.slice(start).split("\n").slice(1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n").trim();
}

function latestTag(id) {
  const tags = run("git", ["tag", "--list", `${id}/v*`], { cwd: root }).split("\n").filter(Boolean);
  return tags.sort((a, b) => compareVersions(b.slice(id.length + 2), a.slice(id.length + 2)))[0];
}

const problems = [];
const commands = {
  layout(list) {
    for (const p of list) {
      for (const file of ["README.md", "LICENSE", "CHANGELOG.md", "locales/zh-CN.yaml"]) {
        if (!existsSync(join(p.dir, file))) problems.push(`${p.name}: ${file} is missing`);
      }
      const zhLocale = join(p.dir, "locales/zh-CN.yaml");
      if (existsSync(zhLocale) && readFileSync(zhLocale, "utf8").trim().length === 0) {
        problems.push(`${p.name}: locales/zh-CN.yaml is empty`);
      }
      if (!p.artifact) problems.push(`${p.name}: package.yaml needs artifact, the file name of its release asset`);
      const changelog = existsSync(join(p.dir, "CHANGELOG.md")) ? readFileSync(join(p.dir, "CHANGELOG.md"), "utf8") : "";
      if (!new RegExp(`^## ${p.version.replaceAll(".", "\\.")}(\\s|$)`, "m").test(changelog)) {
        problems.push(`${p.name}: CHANGELOG.md has no "## ${p.version}" section`);
      }
      const tag = latestTag(p.id);
      if (tag && compareVersions(p.version, tag.slice(p.id.length + 2)) < 0) {
        problems.push(`${p.name}: version ${p.version} is below the released ${tag}`);
      }
    }
  },
  pending(list) {
    list = list.filter(p => !p.fixtureOnly);
    for (const p of list) {
      const tag = `${p.id}/v${p.version}`;
      if (run("git", ["tag", "--list", tag], { cwd: root }).trim()) continue;
      console.log(`${tag}\t${p.name}`);
    }
  },
  async download(list) {
    list = list.filter(p => !p.fixtureOnly);
    if (!only.length) pruneBaselineSlots(list.map((p) => p.id));
    const misses = [];
    for (const p of list) {
      const tag = latestTag(p.id);
      if (!tag) {
        rmSync(baselineSlot(p.id), { recursive: true, force: true });
        if (p.artifact) rmSync(join(packagesDir, p.artifact), { force: true });
        console.log(`${p.id}: not released yet`);
        continue;
      }
      const cached = readCachedBaseline(p, tag);
      if (cached) {
        const dest = join(packagesDir, p.artifact);
        if (!existsSync(dest) || sha256(dest) !== cached.sha256) {
          copyFileSync(cached.cachedFile, dest);
        }
        console.log(`${p.id}: cached baseline ${tag}`);
        continue;
      }
      misses.push({ p, tag });
    }
    const concurrency = 4;
    let cursor = 0;
    async function worker() {
      while (cursor < misses.length) {
        const { p, tag } = misses[cursor++];
        const scratch = mkdtempSync(join(tmpdir(), "pkg-dl-"));
        try {
          await runAsync("gh", ["release", "download", tag, "--pattern", p.artifact, "--dir", scratch, "--clobber"], { cwd: root });
          const downloaded = join(scratch, p.artifact);
          const got = sha256(downloaded);
          const sums = await runAsync("gh", ["release", "view", tag, "--json", "assets", "--jq", ".assets[].name"], { cwd: root });
          if (sums.split("\n").includes("SHA256SUMS")) {
            const listed = await runAsync("gh", ["release", "download", tag, "--pattern", "SHA256SUMS", "--output", "-"], { cwd: root });
            const want = listed.split("\n").find((line) => line.endsWith(`  ${p.artifact}`))?.split(" ")[0];
            if (want !== got) {
              problems.push(`${tag}: ${p.artifact} does not match SHA256SUMS`);
              continue;
            }
          }
          copyFileSync(downloaded, join(packagesDir, p.artifact));
          try {
            writeCachedBaseline(p, tag, downloaded, got);
          } catch {}
          console.log(`${p.id}: downloaded ${tag}`);
        } finally {
          rmSync(scratch, { recursive: true, force: true });
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, misses.length) }, () => worker()));
  },
  "cache-baseline"(list) {
    if (list.length !== 1 || typeof flags.tag !== "string" || typeof flags.artifact !== "string") {
      throw new Error("usage: node scripts/packages.mjs cache-baseline --tag=<id/vX.Y.Z> --artifact=<path> <package>");
    }
    const p = list[0];
    const expectedTag = `${p.id}/v${p.version}`;
    if (flags.tag !== expectedTag) {
      throw new Error(`Tag ${flags.tag} does not match ${expectedTag}`);
    }
    const artifactPath = resolve(flags.artifact);
    if (!existsSync(artifactPath)) {
      throw new Error(`Artifact not found: ${artifactPath}`);
    }
    writeCachedBaseline(p, flags.tag, artifactPath);
    console.log(`${p.id}: cached published baseline ${flags.tag}`);
  },
  catalog(list) {
    list = list.filter(p => !p.fixtureOnly);
    const fresh = join(mkdtempSync(join(tmpdir(), "catalog-")), "catalog-appearance.json");
    writeCatalog(list, fresh);
    const enriched = JSON.parse(readFileSync(fresh, "utf8"));
    const legacy = structuredClone(enriched);
    for (const entry of legacy.packages) {
      if (entry.listing) {
        delete entry.listing.icon;
        delete entry.listing.cover;
      }
    }
    const outputs = [[appearanceFile, enriched], [catalogFile, legacy]];
    for (const [file, doc] of outputs) {
      const content = JSON.stringify(doc, null, 2) + "\n";
      if (!flags.check) writeFileSync(file, content);
      else if (!existsSync(file) || !sameJSON(content, readFileSync(file, "utf8"))) problems.push(file + " is out of date");
    }
    console.log(`catalogs: ${enriched.packages.length} versions`);
  },
  release(list) {
    list = list.filter(p => !p.fixtureOnly);
    const out = resolve(flags.out || "dist");
    const listed = JSON.parse(readFileSync(catalogFile, "utf8")).packages;
    for (const p of list) {
      const tag = `${p.id}/v${p.version}`;
      if (run("git", ["tag", "--list", tag], { cwd: root }).trim()) continue;
      const entry = listed.find((item) => item.id === p.id && item.version === p.version);
      if (!entry) {
        problems.push(`${tag}: catalog.json has no entry for this version`);
        continue;
      }
      const dir = join(out, p.name);
      mkdirSync(dir, { recursive: true });
      run(pkg, ["build", "-o", join(dir, p.artifact), p.dir]);
      const sum = sha256(join(dir, p.artifact));
      if (`sha256:${sum}` !== entry.sha256) {
        problems.push(`${tag}: the built artifact is sha256:${sum}, catalog.json lists ${entry.sha256}`);
        continue;
      }
      writeFileSync(join(dir, "SHA256SUMS"), `${sum}  ${p.artifact}\n`);
      writeFileSync(join(dir, "NOTES.md"), `${changelogSection(p)}\n\nsha256:${sum}\n`);
      console.log(`${tag}\t${p.name}`);
    }
  },
  reproducible(list) {
    const scratch = mkdtempSync(join(tmpdir(), "packages-"));
    for (const p of list) {
      const digests = ["a", "b"].map((n) => {
        const out = join(scratch, `${p.name}.${n}.json`);
        run(pkg, ["build", "-o", out, p.dir]);
        return sha256(out);
      });
      if (digests[0] !== digests[1]) problems.push(`${p.name}: two builds of the same source differ`);
      else console.log(`${p.name}: reproducible sha256:${digests[0]}`);
    }
  },
};

const [command, ...rest] = process.argv.slice(2);
const only = rest.filter((arg) => !arg.startsWith("--"));
const flags = Object.fromEntries(rest.filter((arg) => arg.startsWith("--")).map((arg) => {
  const idx = arg.indexOf("=");
  return idx < 0 ? [arg.slice(2), true] : [arg.slice(2, idx), arg.slice(idx + 1)];
}));
const pkg = flags.pkg || process.env.PKG || "pkg";
if (!commands[command]) {
  console.error("usage: node scripts/packages.mjs layout|pending|download|cache-baseline|catalog [--check]|release [--out=dist]|reproducible [--pkg=path] [package ...]");
  process.exit(2);
}
await commands[command](packages(only));
for (const problem of problems) console.error(problem);
process.exit(problems.length ? 1 : 0);
