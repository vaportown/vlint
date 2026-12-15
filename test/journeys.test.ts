// Copyright (c) 2026 XTE Industries LLC
// SPDX-License-Identifier: MIT

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { readJourneys } from "../src/journeys.ts";

const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));

test("every step in the guide journey has an action and an observable result", () => {
  const { map } = readJourneys(fileURLToPath(new URL("../", import.meta.url)));
  const guide = map.journeys["find-the-journey-recipe"];
  assert.ok(guide);
  for (const step of guide.steps) {
    assert.ok(step.action.trim());
    assert.ok(step.expect.trim());
  }
});

test("the journey recipe maps its example and names only declared journeys", (t) => {
  const recipe = readFileSync(new URL("../docs/recipes.md", import.meta.url), "utf8")
    .split(/^## /mu).find((section) => section.includes("vlint.journeys.json"));
  assert.ok(recipe);
  const json = /^```json\r?\n([\s\S]*?)^```\s*$/mu.exec(recipe)?.[1];
  assert.ok(json);
  const root = mkdtempSync(join(tmpdir(), "vlint-recipe-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  // Treat the recipe as data. Only map it, with a fixed source path and no runnable fixture.
  mkdirSync(join(root, "tests"));
  writeFileSync(join(root, "tests/reschedule.mjs"), 'throw Error("map ran the example")');
  writeFileSync(join(root, "vlint.journeys.json"), json);
  const result = spawnSync(process.execPath, [cli, "map", "reschedule-meeting", "--json"], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const map = JSON.parse(result.stdout);
  assert.deepEqual(map, JSON.parse(json));
  const journey = map.journeys["reschedule-meeting"];
  assert.deepEqual(journey.run, ["node", "tests/reschedule.mjs"]);
  assert.deepEqual(journey.steps.map((step: { image: string }) => step.image), ["moved.png", "restored.png"]);
  for (const [, args] of recipe.matchAll(/^vlint (?:map|walk) (.+)$/gmu)) {
    for (const name of args!.split(/\s+/u).filter((arg) => !arg.startsWith("-"))) {
      assert.ok(Object.hasOwn(map.journeys, name), `No journey named ${name} in the recipe`);
    }
  }
  assert.ok(!existsSync(join(root, ".vlint")));
});

test("an agent discovers a journey without loading the app and replays its fixture once", (t) => {
  const root = mkdtempSync(join(tmpdir(), "vlint-journey-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "tests"));
  writeFileSync(join(root, "vlint.config.ts"), 'throw Error("map discovery ran the app")');
  const journey = {
    title: "Move a meeting", start: "Example week", cwd: "tests", sources: ["tests/replay.mjs"],
    run: [process.execPath, "replay.mjs", "Tuesday at 10"],
    steps: [{ action: "Choose Tuesday", expect: "Meeting at 10", image: "week.png" }],
  };
  const script = join(root, "tests/replay.mjs");
  writeFileSync(script, 'import {writeFileSync} from "node:fs"; if(process.argv[2]!=="Tuesday at 10")process.exit(4); writeFileSync(process.env.VLINT_WALK_DIR+"/week.png","example bytes");');
  const map = { version: 1, journeys: { move: journey } };
  const file = join(root, "vlint.journeys.json");
  writeFileSync(file, JSON.stringify(map));
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args, "--json"], { cwd: join(root, "tests"), encoding: "utf8" });
  assert.deepEqual(JSON.parse(run("map").stdout), map);
  assert.ok(!existsSync(join(root, ".vlint")));
  assert.equal(run("walk", "missing").status, 2);
  const first = run("walk", "move");
  assert.equal(first.status, 0, first.stderr);
  const receipt = JSON.parse(first.stdout);
  assert.deepEqual(JSON.parse(readFileSync(join(root, receipt.directory, "walk.json"), "utf8")), receipt);
  assert.equal(receipt.passed, true);

  writeFileSync(script, 'console.log("no image in this run")');
  const missing = run("walk", "move");
  assert.equal(missing.status, 1);
  assert.match(JSON.parse(missing.stdout).error, /week.png/);
  const second = JSON.parse(missing.stdout);
  assert.notEqual(second.directory, receipt.directory);
  assert.match(readFileSync(join(root, second.directory, "replay.log"), "utf8"), /no image in this run/);
  writeFileSync(script, 'process.exit(7)');
  assert.match(JSON.parse(run("walk", "move").stdout).error, /exit 7/);

  journey.sources[0] = "missing.mjs";
  writeFileSync(file, JSON.stringify(map));
  assert.equal(run("map").status, 2);
});

test("legacy projects keep their snapshots, replay command, and evidence paths", async (t) => {
  const { findConfig, loadProject } = await import("../src/config.ts");
  const { workDirectory } = await import("../src/run.ts");
  const root = mkdtempSync(join(tmpdir(), "vlint-legacy-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, "ra.config.ts");
  writeFileSync(file, "export default { states: {} }");
  assert.equal(findConfig(root), file);
  const legacy = await loadProject(root);
  assert.equal(legacy.file, file);
  assert.equal(workDirectory(legacy, "base"), join(root, ".ra/base"));
  writeFileSync(file, "throw Error('map loaded config')");
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args, "--json"], { cwd: root, encoding: "utf8", env: { ...process.env, PATH: "" } });
  const journey = {
    title: "Replay", start: "Fixture", sources: ["ra.config.ts"],
    steps: [{ action: "Run", expect: "Success" }], run: ["ra", "--version"],
  };
  const map = join(root, "ra.journeys.json");
  writeFileSync(map, JSON.stringify({ version: 1, journeys: { version: journey, env: {
    ...journey, run: [process.execPath, "-e", "if(!process.env.RA_WALK_DIR || process.env.RA_WALK_DIR !== process.env.VLINT_WALK_DIR)process.exit(1)"],
  } } }));
  const walk = (id: string, base: string) => {
    const result = run("walk", id);
    assert.equal(result.status, 0, result.stderr);
    const receipt = JSON.parse(result.stdout);
    assert.equal(receipt.journey, id);
    assert.ok(receipt.directory.startsWith(`${base}/walks/`), receipt.directory);
    assert.deepEqual(JSON.parse(readFileSync(join(root, receipt.directory, "walk.json"), "utf8")), receipt);
  };
  walk("version", ".ra");
  walk("env", ".ra");

  // The config controls snapshots. Walks follow the map, even during a partial rename.
  const primary = join(root, "vlint.config.js");
  writeFileSync(primary, "module.exports = { states: {} }");
  assert.equal(findConfig(root), primary);
  const current = await loadProject(root);
  assert.equal(current.file, primary);
  assert.equal(workDirectory(current, "base"), join(root, ".vlint/base"));
  writeFileSync(primary, "throw Error('map loaded config')");
  walk("version", ".ra");
  writeFileSync(join(root, "vlint.journeys.json"), JSON.stringify({ version: 1, journeys: { primary: journey } }));
  assert.deepEqual(Object.keys(JSON.parse(run("map").stdout).journeys), ["primary"]);
  walk("primary", ".vlint");
  assert.equal(run("walk", "version").status, 2);
});

test("map --summary counts shared images per command and working directory without running code", (t) => {
  const root = mkdtempSync(join(tmpdir(), "vlint-summary-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "tests"));
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args, "--json"], { cwd: root, encoding: "utf8" });
  writeFileSync(join(root, "vlint.config.ts"), 'throw Error("map discovery ran the app")');
  const sample = {
    title: "Move a meeting", start: "Example week", sources: ["vlint.config.ts"],
    run: [process.execPath, "-e", "process.exit(1)"],
    steps: [{ action: "Move", expect: "New time", image: "week.png" }, { action: "Undo", expect: "Original time" }],
  };
  const journeys = {
    move: sample, undo: { ...sample, cwd: "./", steps: [{ ...sample.steps[0], image: "./week.png" }] },
    alternate: { ...sample, cwd: "tests" }, text: { ...sample, steps: [sample.steps[1]], run: [...sample.run, "two words"] },
  };
  writeFileSync(join(root, "vlint.journeys.json"), JSON.stringify({ version: 1, journeys }));
  const result = run("map", "--summary");
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.deepEqual([report.journeys, report.steps, report.imageSteps, report.images, report.sources], [4, 6, 3, 2, 1]);
  assert.deepEqual(report.runs.map((group: { journeys: string[] }) => group.journeys), [["move", "undo"], ["alternate"], ["text"]]);
  assert.deepEqual(report.runs[0].run, sample.run);
  assert.deepEqual(report.runs[0].withoutImages, [{ journey: "move", step: 2 }]);
  assert.deepEqual(report.runs[0].sharedImages, [{
    image: "week.png", references: [{ journey: "move", step: 1 }, { journey: "undo", step: 1 }],
  }]);
  assert.deepEqual(report.runs[1].sharedImages, []);
  assert.deepEqual([report.runs[1].cwd, report.runs[2].images], ["tests", 0]);
  assert.equal(JSON.parse(run("map", "move", "undo", "--summary").stdout).images, 1);
  for (const args of [["walk"], ["walk", "move", "missing"], ["walk", "move", "move"], ["walk", "--all", "move"],
    ["walk", "--summary"], ["map", "--all"], ["check", "--all"], ["look", "--summary"]]) {
    assert.equal(run(...args).status, 2, String(args));
  }
  journeys.text.run.push("bad\0argument");
  writeFileSync(join(root, "vlint.journeys.json"), JSON.stringify({ version: 1, journeys }));
  assert.equal(run("walk", "--all").status, 2);
  assert.ok(!existsSync(join(root, ".vlint")));
});

test("a batch replays each command once, reports extra captures, and isolates every failure", (t) => {
  const root = mkdtempSync(join(tmpdir(), "vlint-batch-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "tests"));
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, "walk", ...args, "--json"], { cwd: root, encoding: "utf8" });
  const script = join(root, "replay.mjs");
  writeFileSync(script, [
    'import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";',
    'const out = process.env.VLINT_WALK_DIR;',
    'if (!out || process.env.RA_WALK_DIR !== out) process.exit(2);',
    'appendFileSync(new URL("runs", import.meta.url), process.argv[2] + "\\n");',
    'mkdirSync(out + "/week");',
    'writeFileSync(out + "/week/moved.png", "example bytes");',
    'writeFileSync(out + "/week/extra.svg", "example bytes");',
    'writeFileSync(out + "/week/empty.png", "");',
    'console.log("example replay");',
    'if (process.argv[2] === "fail") process.exit(5);',
  ].join("\n"));
  const sample = {
    title: "Move", start: "Example week", sources: ["replay.mjs"], run: [process.execPath, script, "move"],
    steps: [{ action: "Move", expect: "New time", image: "week/moved.png" }],
  };
  const fail = { ...sample, run: [process.execPath, script, "fail"] };
  const journeys = {
    move: sample, failed: fail, empty: { ...sample, steps: [{ ...sample.steps[0], image: "week/empty.png" }] },
    missing: { ...sample, steps: [{ ...sample.steps[0], image: "week/missing.png" }] },
    related: { ...fail, steps: [{ ...sample.steps[0], image: "week/later.png" }] },
    alternate: { ...sample, cwd: "tests" }, undo: { ...sample, cwd: "." },
  };
  writeFileSync(join(root, "ra.journeys.json"), JSON.stringify({ version: 1, journeys }));
  const all = run("--all");
  assert.equal(all.status, 1, all.stderr);
  const report = JSON.parse(all.stdout);
  assert.equal(report.passed, false);
  assert.deepEqual(readFileSync(join(root, "runs"), "utf8").trim().split("\n"), ["move", "fail", "move"]);
  const [first, second, third] = report.runs;
  assert.equal(report.runs.length, 3);
  assert.equal(first.passed, false);
  assert.deepEqual(first.journeys.map((j: { passed: boolean }) => j.passed), [true, false, false, true]);
  assert.match(first.journeys[1].error, /empty.png/);
  assert.match(first.journeys[2].error, /missing.png/);
  assert.deepEqual(first.extraImages, ["week/extra.svg"]);
  assert.deepEqual([first.imageSteps, first.images], [4, 3]);
  assert.deepEqual(first.missingImages, ["week/empty.png", "week/missing.png"]);
  assert.deepEqual(first.sharedImages, [{
    image: "week/moved.png", references: [{ journey: "move", step: 1 }, { journey: "undo", step: 1 }],
  }]);
  assert.deepEqual(third.sharedImages, []);
  assert.deepEqual(second.missingImages, ["week/later.png"]);
  for (const item of second.journeys) assert.match(item.error, /exit 5/);
  assert.equal(third.passed, true);
  assert.notEqual(first.directory, third.directory);
  for (const command of report.runs) {
    assert.ok(command.durationMs >= 0);
    assert.match(command.directory, /^\.ra\/walks\//);
    assert.deepEqual(JSON.parse(readFileSync(join(root, command.directory, "walk.json"), "utf8")), command);
  }
  const selected = run("undo", "move");
  assert.equal(selected.status, 0, selected.stderr);
  const again = JSON.parse(selected.stdout);
  assert.equal(again.passed, true);
  assert.equal(again.runs.length, 1);
  assert.notEqual(again.runs[0].directory, first.directory);
  assert.deepEqual(again.runs[0].journeys.map((j: { journey: string }) => j.journey), ["undo", "move"]);

  const text = spawnSync(process.execPath, [cli, "walk", "--all"], { cwd: root, encoding: "utf8" });
  assert.equal(text.status, 1, text.stderr);
  assert.equal(text.stdout.match(/Replay stopped with exit 5\./gu)?.length, 1, text.stdout);
  assert.match(text.stdout, /2 journeys affected\. 1 image missing\.\n  failed, related/);
  const log = text.stdout.match(/^  Log (.+replay\.log)$/mu)?.[1];
  assert.ok(log);
  assert.match(readFileSync(log, "utf8"), /example replay/);
  assert.match(text.stdout, /Failed: missing\. Replay did not produce week\/missing.png\./);
  assert.match(text.stdout, /Passed: alternate\./);
});
