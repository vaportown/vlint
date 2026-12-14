// Copyright (c) 2026 XTE Industries LLC
// SPDX-License-Identifier: MIT

// Renders the README's flow diagram (site/figures/flow.html, light and dark at 2x), the README's look figure
// (site/figures/look.html, light and dark at 2x), and the OpenGraph share card (site/figures/social.html, 1280x640 at 2x),
// with vlint's own browser launch. Run it after changing a figure:
// `bun run figures`, in the machine's browser lane if it has one.
// `node site/figures/render.ts <folder>` writes the pictures to that folder instead, to compare them first.
import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { openBrowser } from "../../src/index.ts";

const repo = join(import.meta.dirname, "..", "..");
const out = process.argv[2] ?? join(repo, ".github", "media");
mkdirSync(out, { recursive: true });
const source = pathToFileURL(join(import.meta.dirname, "flow.html"));
const lookSource = pathToFileURL(join(import.meta.dirname, "look.html"));
const socialSource = pathToFileURL(join(import.meta.dirname, "social.html"));
const fixtureDir = join(repo, "test", "fixtures", "site");

const fixtureFiles: Record<string, { path: string; type: string }> = {
  "/broken": { path: join(fixtureDir, "broken.html"), type: "text/html; charset=utf-8" },
  "/site.css": { path: join(fixtureDir, "site.css"), type: "text/css; charset=utf-8" },
  "/ok.png": { path: join(fixtureDir, "ok.png"), type: "image/png" },
};

const server = createServer((req, res) => {
  const entry = fixtureFiles[req.url ?? ""];
  if (!entry) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { "content-type": entry.type });
  res.end(readFileSync(entry.path));
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address() as AddressInfo;
const fixtureOrigin = `http://127.0.0.1:${port}`;

let owned: Awaited<ReturnType<typeof openBrowser>> | undefined;
try {
  owned = await openBrowser({ from: repo, handleSignals: true });
  console.log(`browser: Chromium ${owned.receipt.version}, playwright-core ${owned.receipt.playwright}, ${owned.receipt.executable}`);
  for (const [theme, file] of [
    ["light", "vlint-flow.png"],
    ["dark", "vlint-flow-dark.png"],
  ] as const) {
    const context = await owned.browser.newContext({ viewport: { width: 830, height: 700 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await page.goto(`${source.href}?theme=${theme}`);
    await page.waitForLoadState("load");
    await page.evaluate(() => document.fonts.ready);
    const figure = page.locator(".flow");
    await figure.screenshot({ path: join(out, file) });
    const box = await figure.boundingBox();
    console.log(`${join(out, file)}: ${Math.round((box?.width ?? 0) * 2)}×${Math.round((box?.height ?? 0) * 2)}`);
    await context.close();
  }

  const fixtureContext = await owned.browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const fixturePage = await fixtureContext.newPage();
  await fixturePage.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.origin === fixtureOrigin ? route.continue() : route.abort("blockedbyclient");
  });
  await fixturePage.goto(`${fixtureOrigin}/broken`);
  await fixturePage.waitForLoadState("load");
  await fixturePage.evaluate(() => document.fonts.ready);
  const phoneShot = `data:image/png;base64,${(await fixturePage.screenshot()).toString("base64")}`;
  const pinTops = await fixturePage.evaluate(() => {
    const selectors = ["#wide .too-wide", "#cut button", "#spill .tight", "#stack", "#covered .under", "#tiny", "#faint .faint"];
    return selectors.map((selector) => {
      const rect = document.querySelector(selector)!.getBoundingClientRect();
      return ((rect.top + rect.height / 2) / window.innerHeight) * 100;
    });
  });
  await fixtureContext.close();

  for (const [theme, file] of [
    ["light", "vlint-look.png"],
    ["dark", "vlint-look-dark.png"],
  ] as const) {
    const context = await owned.browser.newContext({ viewport: { width: 830, height: 700 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await page.goto(`${lookSource.href}?theme=${theme}`);
    await page.waitForLoadState("load");
    await page.evaluate(({ shot, tops }) => {
      const img = document.getElementById("shot") as HTMLImageElement;
      img.src = shot;
      document.querySelectorAll<HTMLElement>(".pin").forEach((pin, i) => {
        if (tops[i] !== undefined) pin.style.top = `${tops[i]!.toFixed(2)}%`;
      });
    }, { shot: phoneShot, tops: pinTops });
    await page.evaluate(async () => {
      const img = document.getElementById("shot") as HTMLImageElement;
      if (!img.complete) await img.decode();
      await document.fonts.ready;
    });
    const figure = page.locator(".look");
    await figure.screenshot({ path: join(out, file) });
    const box = await figure.boundingBox();
    console.log(`${join(out, file)}: ${Math.round((box?.width ?? 0) * 2)}×${Math.round((box?.height ?? 0) * 2)}`);
    await context.close();
  }

  const socialContext = await owned.browser.newContext({ viewport: { width: 640, height: 320 }, deviceScaleFactor: 2 });
  const socialPage = await socialContext.newPage();
  await socialPage.goto(socialSource.href);
  await socialPage.waitForLoadState("load");
  await socialPage.evaluate(() => document.fonts.ready);
  const card = socialPage.locator(".card");
  await card.screenshot({ path: join(out, "social-preview.png") });
  const cardBox = await card.boundingBox();
  console.log(`${join(out, "social-preview.png")}: ${Math.round((cardBox?.width ?? 0) * 2)}×${Math.round((cardBox?.height ?? 0) * 2)}`);
  await socialContext.close();
} finally {
  await owned?.close();
  server.closeAllConnections?.();
  server.close();
}
