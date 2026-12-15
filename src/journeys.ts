// Copyright (c) 2026 XTE Industries LLC
// SPDX-License-Identifier: MIT

import { spawn, type ChildProcess } from "node:child_process";
import { closeSync, existsSync, mkdtempSync, openSync, readdirSync, readFileSync, statSync, writeFileSync, writeSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { ConfigError } from "./config.ts";
import { workDirectory } from "./run.ts";

interface Step { action: string; expect: string; image?: string }
interface Journey { title: string; start: string; steps: Step[]; run: string[]; cwd?: string; sources: string[] }
interface MapFile { version: 1; journeys: Record<string, Journey> }
const files = ["vlint.journeys.json", "ra.journeys.json"];

function fail(message: string): never { throw new ConfigError(message); }
function object(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }
function words(value: unknown): value is string { return typeof value === "string" && value.trim().length > 0; }
function strings(value: unknown): value is string[] { return Array.isArray(value) && value.length > 0 && value.every(words); }
function local(path: string): boolean {
  return !isAbsolute(path) && !path.includes("\\") && !path.split("/").includes("..") && !path.includes("\0");
}
function requirePath(root: string, path: string, label: string, directory = false): void {
  if (!local(path)) fail(`${label}: expected a project-relative path, got ${path}.`);
  const stat = statSync(resolve(root, path), { throwIfNoEntry: false });
  if (!(directory ? stat?.isDirectory() : stat?.isFile())) fail(`${label}: missing ${directory ? "directory" : "source"} ${path}.`);
}

/** Discovery never imports or executes the project, including its browser config. */
export function readJourneys(from = process.cwd()): { root: string; file: string; map: MapFile } {
  let root = resolve(from);
  let name: string | undefined;
  while (!(name = files.find((candidate) => existsSync(join(root, candidate))))) {
    if (dirname(root) === root || existsSync(join(root, ".git"))) fail(`No vlint.journeys.json or ra.journeys.json in this project. Add a journey with its starting fixture, user actions, expected results and a replay command.`);
    root = dirname(root);
  }
  const file = join(root, name);
  let map: unknown;
  try { map = JSON.parse(readFileSync(file, "utf8")); }
  catch (error) { fail(`Cannot read ${file}: ${(error as Error).message}`); }
  if (!object(map) || map.version !== 1 || !object(map.journeys) || !Object.keys(map.journeys).length) fail(`${file} needs version 1 and at least one named journey.`);
  for (const [id, journey] of Object.entries(map.journeys)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id) || !object(journey)) fail(`Invalid journey ${JSON.stringify(id)}.`);
    if (!words(journey.title) || !words(journey.start) || !strings(journey.run) || !strings(journey.sources)) {
      fail(`${id} needs a title, starting fixture, replay command as an argument array, and source files.`);
    }
    if (journey.run.some((arg) => arg.includes("\0"))) fail(`${id}: replay arguments cannot contain null bytes.`);
    for (const source of journey.sources) requirePath(root, source, id);
    if (journey.cwd !== undefined) {
      if (!words(journey.cwd)) fail(`${id}: cwd needs a project-relative directory.`);
      requirePath(root, journey.cwd, id, true);
    }
    if (!Array.isArray(journey.steps) || !journey.steps.length) fail(`${id} needs at least one step.`);
    const images = new Set([resolve("/", "walk.json"), resolve("/", "replay.log")]);
    for (const [index, step] of journey.steps.entries()) {
      if (!object(step) || !words(step.action) || !words(step.expect)) fail(`${id} step ${index + 1} needs a user action and observable result.`);
      if (step.image === undefined) continue;
      if (!words(step.image) || !local(step.image) || resolve("/", step.image) === "/" || images.has(resolve("/", step.image))) fail(`${id} step ${index + 1} needs a distinct relative image path.`);
      images.add(resolve("/", step.image));
    }
  }
  return { root, file, map: map as unknown as MapFile };
}

export function describeJourney(id: string, journey: Journey): string {
  const lines = [`${id} — ${journey.title}`, `Start: ${journey.start}`];
  journey.steps.forEach((step, index) => {
    lines.push(`  ${index + 1}. ${step.action}`, `     Expect: ${step.expect}`);
    if (step.image) lines.push(`     Image: ${step.image}`);
  });
  lines.push(`Sources: ${journey.sources.join(", ")}`, `Replay: vlint walk ${id}`);
  return lines.join("\n");
}

let active: ChildProcess | undefined;
export function stopWalk(signal: NodeJS.Signals): void {
  if (!active?.pid) return;
  try {
    if (process.platform === "win32") active.kill(signal);
    else process.kill(-active.pid, signal);
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error; }
}

type Entry = [string, Journey];
interface Replay { cwd: string; run: string[]; entries: Entry[] }

function relativePath(root: string, path: string): string {
  return relative(root, resolve(root, path)).split(sep).join("/") || ".";
}

// A fixture receives the same arguments and environment for every journey in its group.
// Never reuse an earlier invocation's directory, even when the command is unchanged.
function replays(root: string, entries: Entry[]): Replay[] {
  const groups = new Map<string, Replay>();
  for (const entry of entries) {
    const { cwd = ".", run } = entry[1];
    const directory = relativePath(root, cwd);
    const key = JSON.stringify([directory, run]);
    const group = groups.get(key) ?? { cwd: directory, run, entries: [] };
    group.entries.push(entry);
    groups.set(key, group);
  }
  return [...groups.values()];
}

interface Reference { journey: string; step: number }

function checkpoints(root: string, entries: Entry[]) {
  const byImage = new Map<string, Reference[]>();
  const withoutImages: Reference[] = [];
  let steps = 0;
  for (const [journey, fixture] of entries) {
    steps += fixture.steps.length;
    for (const [index, step] of fixture.steps.entries()) {
      const ref = { journey, step: index + 1 };
      if (!step.image) {
        withoutImages.push(ref);
        continue;
      }
      const name = relativePath(root, step.image);
      const references = byImage.get(name) ?? [];
      references.push(ref);
      byImage.set(name, references);
    }
  }
  const sharedImages = [...byImage].flatMap(([image, references]) => references.length > 1 ? [{ image, references }] : []);
  const counts = { steps, imageSteps: steps - withoutImages.length, images: byImage.size, withoutImages, sharedImages };
  return { byImage, counts };
}

function describeCheckpoints(counts: ReturnType<typeof checkpoints>["counts"]): void {
  const list = (refs: Reference[]) => refs.map(({ journey, step }) => `${journey} #${step}`).join(", ");
  console.log(`  ${counts.imageSteps} of ${counts.steps} steps reference ${counts.images} distinct images.`);
  if (counts.withoutImages.length) console.log(`  Steps without images: ${list(counts.withoutImages)}`);
  for (const { image, references } of counts.sharedImages) console.log(`  Shared ${image}: ${list(references)}`);
}

function summarize(root: string, groups: Replay[], json: boolean): void {
  const sources = new Set<string>();
  const runs = groups.map(({ cwd, run, entries }) => {
    for (const [, journey] of entries) {
      for (const source of journey.sources) sources.add(relativePath(root, source));
    }
    return { cwd, run, journeys: entries.map(([id]) => id), ...checkpoints(root, entries).counts };
  });
  const journeys = runs.reduce((sum, group) => sum + group.journeys.length, 0);
  const steps = runs.reduce((sum, group) => sum + group.steps, 0);
  const imageSteps = runs.reduce((sum, group) => sum + group.imageSteps, 0);
  const images = runs.reduce((sum, group) => sum + group.images, 0);
  if (json) {
    console.log(JSON.stringify({ journeys, steps, imageSteps, images, sources: sources.size, runs }, null, 2));
    return;
  }
  console.log(`Journeys: ${journeys}. Replay commands: ${runs.length}. Source files: ${sources.size}.`);
  console.log(`Steps with images: ${imageSteps} of ${steps}. Distinct images across commands: ${images}.`);
  for (const group of runs) {
    console.log(`\n${group.journeys.join(", ")}\n  ${JSON.stringify(group.run)} in ${group.cwd}`);
    describeCheckpoints(group);
  }
}

async function replay(group: Replay, root: string, output: string, json: boolean): Promise<string | null> {
  const args = group.run[0] === "vlint" || group.run[0] === "ra" ? [process.execPath, process.argv[1]!, ...group.run.slice(1)] : group.run;
  const log = openSync(join(output, "replay.log"), "wx");
  const child = spawn(args[0]!, args.slice(1), {
    cwd: resolve(root, group.cwd), env: { ...process.env, VLINT_WALK_DIR: output, RA_WALK_DIR: output },
    detached: process.platform !== "win32", stdio: ["ignore", "pipe", "pipe"],
  });
  active = child;
  for (const stream of [child.stdout!, child.stderr!]) {
    stream.on("data", (chunk: Buffer) => writeSync(log, chunk));
  }
  child.stdout!.pipe(json ? process.stderr : process.stdout, { end: false });
  child.stderr!.pipe(process.stderr, { end: false });
  const problem = await new Promise<string | null>((done) => {
    child.once("error", (error) => done(error.message));
    child.once("close", (code, signal) => done(code === 0 ? null : `Replay stopped with ${signal ?? `exit ${code}`}.`));
  });
  closeSync(log);
  active = undefined;
  return problem;
}

function results(group: Replay, output: string, problem: string | null) {
  const { byImage, counts } = checkpoints(output, group.entries);
  const missingImages = [...byImage.keys()].filter((name) => {
    const stat = statSync(join(output, name), { throwIfNoEntry: false });
    return !stat?.isFile() || stat.size === 0;
  });
  const missing = new Set(missingImages);
  const journeys = group.entries.map(([journey, { steps }]) => {
    const absent = steps.flatMap(({ image }) => image && missing.has(relativePath(output, image)) ? [image] : []);
    const error = problem ?? (absent.length ? `Replay did not produce ${absent.join(", ")}.` : null);
    return { journey, passed: error === null, error, steps };
  });
  const extraImages = readdirSync(output, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && /\.(png|svg|jpe?g|webp|gif|avif)$/iu.test(entry.name))
    .map((entry) => relativePath(output, join(entry.parentPath, entry.name)))
    .filter((name) => !byImage.has(name)).sort();
  return { passed: journeys.every((item) => item.passed), journeys, ...counts, missingImages, extraImages };
}

export async function journeyCommand(command: "map" | "walk", names: string[],
  { json = false, all = false, summary = false }: { json?: boolean; all?: boolean; summary?: boolean }): Promise<number> {
  if (command === "walk" && (all ? names.length > 0 : names.length === 0)) fail("Usage: vlint walk <journey…> | --all");
  if (new Set(names).size !== names.length) fail("Choose each journey once.");
  const project = readJourneys();
  const { journeys } = project.map;
  const entries: Entry[] = names.length === 0 ? Object.entries(journeys) : names.map((id) => {
    if (!Object.hasOwn(journeys, id)) fail(`No journey ${JSON.stringify(id)}. Choose from ${Object.keys(journeys).join(", ")}.`);
    return [id, journeys[id]!];
  });
  const groups = replays(project.root, entries);
  if (command === "map") {
    if (summary) summarize(project.root, groups, json);
    else console.log(json ? JSON.stringify({ version: 1, journeys: Object.fromEntries(entries) }, null, 2) :
      entries.map(([id, journey]) => describeJourney(id, journey)).join("\n\n"));
    return 0;
  }

  const single = names.length === 1;
  const runs = [];
  for (const group of groups) {
    const output = mkdtempSync(join(workDirectory(project, "walks"), group.entries[0]![0] + "-"));
    if (!json) for (const [id, journey] of group.entries) console.log(describeJourney(id, journey));
    const start = performance.now();
    const problem = await replay(group, project.root, output, json);
    const durationMs = Math.round(performance.now() - start);
    const run = { ...results(group, output, problem), directory: relativePath(project.root, output), durationMs };
    runs.push(run);
    // Existing callers read one journey directly from both stdout and walk.json.
    const receipt = single
      ? { ...run.journeys[0]!, directory: run.directory, durationMs, extraImages: run.extraImages }
      : run;
    writeFileSync(join(output, "walk.json"), JSON.stringify(receipt, null, 2) + "\n");
    if (!json) {
      if (problem && run.journeys.length > 1) {
        const missing = run.missingImages.length;
        console.log(`${problem} ${run.journeys.length} journeys affected. ${missing} ${missing === 1 ? "image" : "images"} missing.`);
        console.log(`  ${run.journeys.map((item) => item.journey).join(", ")}`);
        console.log(`  Log ${join(output, "replay.log")}`);
      } else {
        for (const item of run.journeys) console.log(`${item.passed ? "Passed" : "Failed"}: ${item.journey}. ${item.error ?? ""}`);
      }
      if (!single) describeCheckpoints(run);
      if (run.extraImages.length) console.log(`Images outside this selection: ${run.extraImages.join(", ")}`);
      console.log(`Evidence (${durationMs} ms): ${output}`);
    } else if (single) console.log(JSON.stringify(receipt));
  }
  const passed = runs.every((run) => run.passed);
  if (json && !single) console.log(JSON.stringify({ passed, runs }));
  return passed ? 0 : 1;
}
