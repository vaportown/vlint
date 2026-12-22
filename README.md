# vlint

**Find layout bugs on the first render**

[![Docs](https://img.shields.io/badge/docs-vaportown.github.io%2Fvlint-111827)](https://vaportown.github.io/vlint/)
[![Release](https://img.shields.io/github/v/release/vaportown/vlint?label=release)](https://github.com/vaportown/vlint/releases/latest)
[![CI](https://github.com/vaportown/vlint/actions/workflows/ci.yml/badge.svg)](https://github.com/vaportown/vlint/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)

A receipt fits one phone and scrolls sideways on another. vlint is a visual linter that measures layout and contrast in Chromium and names the elements involved. You can start without a reference screenshot.

[Try it](#start) · [Ask your agent](#ask-your-agent) · [Compare approaches](#how-it-compares) · [Check your app](#check-a-page-in-your-app) · [Replay a journey](#replay-web-and-native-user-journeys) · [Browse the docs](https://vaportown.github.io/vlint/)

## Start

You’ll need Node 22.18 or later on macOS or Linux. Start in an empty directory. This installs two local dev dependencies, downloads Chromium, and opens a sample receipt on vapor.town.

```sh
npm install -D https://github.com/vaportown/vlint/releases/download/v0.10.0/vaportown-vlint-0.10.0.tgz playwright-core@1.65.1 &&
  npx playwright-core install chromium &&
  npx vlint look https://vapor.town/examples/receipt/ --at narrow,phone
```

Look for this line in the report for the narrower screen.

<!-- watch[vlint.install] -->
```text
page-scroll  The page scrolls sideways by 36px. Sticking out: h1 "Order receipt" inside main#fit.receipt (306px wide, ends 19px past the edge).
```

<!-- watch[vlint.install,vlint.views] -->
At 320px, the receipt extends 36px past the screen. Its heading sticks out by 19px. At 390px, both fit. Save a copy of the narrow screenshot before trying the fitted receipt. Both runs use the same file names.

<!-- watch[vlint.install] -->
```sh
npx vlint look 'https://vapor.town/examples/receipt/#fit' --at narrow,phone
```

<!-- watch[vlint.install] -->
Expect `no findings` at both widths. Open the screenshots listed in the report and compare the right edge. Use [Bun](#setting-up) if that’s your package manager.

### Ask your agent

Paste this into a coding agent in your project.

<!-- watch[vlint.install] -->
```text
Set up vlint (https://github.com/vaportown/vlint) in this repo.
Read the README and the project’s run instructions. Check Node,
the lockfile, and any installed Playwright and vlint versions.
Reuse compatible tools. Install missing project dependencies
with this repo’s package manager and use the matching Chromium.
Run the sample receipt and its #fit version at narrow and phone.
Save the first screenshots separately before the paths are reused.
Expect 36px of overflow only on the narrow, unfitted receipt.
Then run vlint look on a local page with sample data at both sizes.
If that needs a login or private data, stop at the sample.
Show the findings, screenshot paths, diff, and rerun command.
Leave the UI and CI alone. Do not commit or publish.
```

### Check a page in your app

If your project already has `playwright` or `@playwright/test`, leave `playwright-core` out and install the browser with `npx playwright install chromium`.

Start your app in a second terminal. Replace the example address with its local URL.

```sh
npx vlint look http://127.0.0.1:3000/ --at narrow,phone
```

That first look needs no config. By default, vlint saves the first screen and up to 12,000 pixels of the page as separate PNGs. The report lists findings and paths to the saved pictures. It includes an accessibility outline when there are entries and a layout sketch when vlint detects page regions. [Name your app’s states](#setting-up) to check them together with `vlint check`, or [map a user journey](#replay-web-and-native-user-journeys) to verify a sequence of actions. [Install the skill](#for-coding-agents) to give your coding agent the same workflow.

For native apps, `vlint walk` runs your project’s UI tests and keeps their screenshots and logs.

## What it finds

vlint catches rendered CSS layout bugs—clipped text, overflow, overlap, misaligned icons, uneven gutters, full-bleed edge slivers, covered buttons and sideways scrolling—plus low WCAG contrast and missing accessible names. Each finding names the DOM element and gives the exact pixel or contrast measurement when it can.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/media/vlint-look-dark.png">
  <img src=".github/media/vlint-look.png" width="830" alt="A phone screenshot of vlint's broken fixture page with seven numbered problems, beside the sentences vlint printed for them: the page scrolls sideways by 531px, a button's label is cut off by 84px, a long word runs 119px past its box, two lines are drawn over each other, a Pay now button is covered by another element, two tap targets are 18 by 18 pixels, and grey text has 1.9:1 contrast.">
</picture>

<!-- claim[vlint.findings] -->
The picture shows seven findings from `vlint look broken --at phone` on the [fixture page](test/fixtures/site/broken.html). The list below covers every finding kind in the [reference](docs/findings.md).

- **Layout:**
  - [`page-scroll`](docs/findings.md#page-scroll): the page scrolls sideways.
  - [`cut-off`](docs/findings.md#cut-off): text or a control is clipped by a box that hides overflow.
  - [`spill`](docs/findings.md#spill): text runs out of its box.
  - [`overlap`](docs/findings.md#overlap): two pieces of text are painted over each other.
  - [`off-center`](docs/findings.md#off-center): an icon sits high or low beside its text, or a single-line box holds its text off the vertical middle.
  - [`uneven-gutter`](docs/findings.md#uneven-gutter): a framed bar sits between two painted surfaces with unequal vertical gutters (such as a doubled margin plus grid padding).
  - [`edge-sliver`](docs/findings.md#edge-sliver): a full-bleed bottom surface stops a few pixels short of the page edge, exposing a thin strip of `body` background.
  - [`band-alignment`](docs/findings.md#band-alignment): a header or footer bar breaks the horizontal gutter rail established by the page's other framed bands.
  - [`floating-footer`](docs/findings.md#floating-footer): a short page leaves its footer stranded high above an empty viewport bottom.
  - [`detached-heading`](docs/findings.md#detached-heading): bottom alignment (`align-items: end`) drops a heading far below its eyebrow and companion lead text.
  - [`sticky-gap`](docs/findings.md#sticky-gap): a floating sticky top bar leaves an unmasked gap at the top edge where scrolled content peeks through.
  - [`covered`](docs/findings.md#covered): something sits on top of a control, so a click would land on that instead.
- **Reading and reaching:**
  - [`contrast`](docs/findings.md#contrast): text has too little contrast with what is painted behind it.
  - [`small-target`](docs/findings.md#small-target): tap targets on touch views are small and crowded.
  - [`combobox`](docs/findings.md#combobox): an expanded combobox hides its choices from assistive technology or points to an unavailable choice.
  - [`panel`](docs/findings.md#panel) flags an expanded button or selected tab whose panel is missing or hidden from assistive technology.
  - [`no-name`](docs/findings.md#no-name): a control has no accessible name, or an image has no alt text.
- **Content:**
  - [`image`](docs/findings.md#image): an image failed to load, or its aspect ratio changed by more than 8% under `object-fit: fill`.
  - [`blank`](docs/findings.md#blank): the page shows nothing.
  - [`document`](docs/findings.md#document): there is no title or viewport, or the status is unexpected.
  - [`error-overlay`](docs/findings.md#error-overlay): a dev-server error overlay appears in the DOM.
- **Behaviour:**
  - [`console`](docs/findings.md#console): an error was logged.
  - [`request`](docs/findings.md#request): a request failed or answered 4xx/5xx.
  - [`outside`](docs/findings.md#outside): a request left the world.
  - [`load`](docs/findings.md#load): the page did not load.
  - [`busy`](docs/findings.md#busy): a request stayed open too long, a check timed out, or vlint could not verify the page size.
  - [`expect` and `steps`](docs/findings.md#expect-and-steps): your own checks or steps failed.

A false alarm sends an agent to change a page that was right, so vlint counts one as a bug. Its twin fixture, [`tricky.html`](test/fixtures/site/tricky.html), holds 14 sections of things that only look wrong, such as deliberate ellipses, line clamps, scrolling strips, off-screen drawers, and screen-reader-only text. vlint's tests fail if it reports anything there, at desktop or phone size, in dark mode, with scripts off, or after a jump down the page. [docs/findings.md](docs/findings.md) says how each kind is decided, what it deliberately leaves alone, and how to accept one.

## How it works

vlint renders your real web app in headless Chromium inside a closed network fixture and measures DOM geometry, hit targets and painted pixels directly. You can give each test state its own fixtures for network replies, server upstreams, storage, cookies and time, and the browser reports requests that the fixture rules leave unanswered.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/media/vlint-flow-dark.png">
  <img src=".github/media/vlint-flow.png" width="830" alt="How vlint lints a web page. Your web app runs in Chromium at each screen size you list. Its requests go to the world, the mocking half, where the replies you write answer and anything else is stopped. What the app drew goes to the look, the visual linter, which measures layout and contrast with no AI model. Your agent reads one sentence per problem, such as: “Subscribe to updates” is cut off on the right by its own box (84px hidden).">
</picture>

### The world: the mocking half

The world is everything outside your app, and you describe it in `vlint.config.ts`. For a direct HTTP request, vlint checks these categories in order. If several replies match, the most specific reply wins. On a deployment, vlint skips the reply step for the app’s own paths.

1. **A reply you wrote** (`replies`) answers in the server's place.
2. **A host you block** (`block`), such as analytics, is dropped quietly.
3. **The app itself** answers its own paths.
4. **A host you allow** (`allow`), such as a font CDN, is really reached.
5. **Anything else** is stopped and reported as an `outside` finding.

The broken fixture page makes seven requests. The app answers five, and the two to `api.example.com` and `analytics.example.com`, which nothing in its world answers, are stopped and reported.

The [browser](#the-browser) also restricts hosts for requests that routing misses. A redirect can reach a host allowed by any state in the run, even on a different path. An `allow` rule of `*` removes the browser’s host restriction for the whole run. Use `vlint doctor` to test the browser with an empty allow list.

A **state** is a URL into a world: a path, plus the replies, storage, cookies, and clock that go with it, and optional steps. You name each state once, such as an empty inbox, a failed payment, or a name 80 characters long, and vlint looks at it through every **view** you list, such as desktop, a phone, and dark mode. When vlint launches your server, you can direct its calls to stand-ins (`upstreams`).

### The look: the visual linter

The look reads the rendered page five ways, and no AI model takes part in any of them:

| Reading | How vlint takes it | What it finds |
| --- | --- | --- |
| Boxes | The layout engine's own rectangles for each element and each line of text, set against the screen, the boxes that clip them, each other, and each image's own size. | `page-scroll`, `cut-off`, `spill`, `overlap`, `off-center`, `uneven-gutter`, `edge-sliver`, `band-alignment`, `floating-footer`, `detached-heading`, `small-target`, `image`, `blank` |
| What is on top | vlint checks what covers the centre of a control and what shows above a sticky bar. It tests up to 80 scroll positions, starting at the top. In built-in views, half-screen steps cover about 40 screens. | `covered`, `sticky-gap` |
| Two pictures | The page as it is, and the page with every glyph made transparent, which shows the true background under each line of text, whatever painted it: a gradient, a photo, an overlay, or a blend. | `contrast` |
| Roles, names, and the document | The outline summarizes roles and names from Playwright's accessibility snapshot. vlint follows references from controls to their choices and panels, and checks the page's title, viewport, and response status. | `combobox`, `panel`, `no-name`, `document`, `error-overlay` |
| The console and the network | Console errors, failed requests, and requests that stay open for the full `settle` interval (5 seconds by default). | `console`, `request`, `outside`, `load`, `busy` |

Your own checks add the last two kinds, `expect` and `steps`.

Read the findings first and open the pictures when you need to see the result. Use `vlint check` in CI to exit with `1` for unaccepted findings.

## How it compares

Pick a check based on what could go wrong with the receipt.

| Question | Start with | What to look for |
| --- | --- | --- |
| Can I read the receipt on my phone? | Resize the browser | Look at the right edge and scroll sideways. Try a longer product name. |
| Where does the layout overflow? | vlint | Measure both widths on the first run. Use the named element and the screenshot to locate the problem. |
| At which widths does it break? | [renderlint](https://github.com/ngocanhnckh/renderlint) | Sweep widths or stress the layout with longer text when two examples leave gaps. |
| Did the receipt change since approval? | [Playwright screenshots](https://playwright.dev/docs/test-snapshots) or [Chromatic](https://www.chromatic.com/docs/visual/) | Compare with an approved image to spot a changed typeface or a missing shipping line. |
| Can a screen reader identify the controls? | [axe-core](https://github.com/dequelabs/axe-core) and a manual check | Check accessible names and roles. Try navigating the page with a screen reader. |
| Is the total correct? | A test assertion | Check that $18 plus $4 reads $22. A wrong total can fit perfectly. |

### Why not send screenshots to a vision model?

A screenshot helps a reviewer judge whether the total stands out. The image may end at the edge of the screen. vlint measures the page in Chromium and reports how far the receipt extends past that edge.

### Does vlint need baseline screenshots?

No. `vlint check` tests the current render. To compare two versions, use `vlint snap` and `vlint diff` for a list of elements that moved, changed size, appeared, or disappeared.

### How does vlint fit with Playwright, axe-core and renderlint?

Use [Playwright CLI](https://github.com/microsoft/playwright-cli) or [Playwright MCP](https://github.com/microsoft/playwright-mcp) to find a path through your app. Choose the checks above for each step. If your app fetches orders, give each state a different API reply to try an empty order or a shipping error. A [journey](#replay-web-and-native-user-journeys) can run your assertions and keep the screenshots.

## Replay web and native user journeys

Describe each goal in `vlint.journeys.json` with a fixture, actions, expected results, source files, and a replay command. Add an image path to each step you want to inspect. Use `vlint map --summary` to count the steps with images and see which goals share a replay. In a trusted checkout, run `vlint walk <journey>` for one goal or name several together. Journeys with the same command and working directory share a single run.

### Can vlint test a native app?

Yes. On macOS, for example, `vlint walk` can run a Swift test on a Mac. The Swift test opens the native window, drives the controls, checks the result and captures screenshots. vlint starts that test, checks its exit status and the declared images, then keeps the screenshots and test log. The native test owns the assertions. Use the screenshots to review what the user sees.

A web journey can use `vlint check` as its runner. Chromium renders the page and vlint also measures layout and contrast.

### Try a working walkthrough

This repository has a journey that opens the coding agent guide and follows its link to a worked example. In a clone, install the locked dependencies with `bun install`, then run the example:

```sh
node node_modules/playwright-core/cli.js install chromium
bun run site
node src/cli.ts map find-the-journey-recipe
node src/cli.ts walk find-the-journey-recipe
```

Open the checkpoint images in order. `walk.json` records the steps and outcome, and `replay.log` holds the test output. Follow [Map and replay a user journey](docs/recipes.md#map-and-replay-a-user-journey) to add a flow with a meaningful recovery step to your own app. If the app publishes an image from a native preview in its guide, [verify the published image against the capture](docs/recipes.md#product-examples-in-a-guide-or-tour).

## When to use it

Use a visual linter when correctness depends on real browser rendering—font metrics, the CSS cascade, responsive reflow, stacking order and dark-mode contrast. Each browser look loads the real page and waits for it to settle.

**Use vlint when:**

- **The question is “what does a person see here?”** For example, whether this fits at 320px, whether dark mode keeps the text readable, whether anything covers the button, and whether the long name spills out of its card. Only the layout engine knows, because the answer depends on the fonts, the cascade, and the width of the screen.
- **The state is expensive to reach by hand.** Examples are an empty inbox, a failed payment, a 3,000-row table, an upstream returning 500, a name 80 characters long, or a clock just before midnight. You name each one once as a URL plus a fake world, and from then on one command reaches it.
- **A change has a visual blast radius.** Examples are a CSS refactor, a design-token change, or a dependency bump. Run `vlint snap`, make the change, then run `vlint diff`. It tells you which elements moved, resized, appeared, or vanished, which outline lines changed, and which findings are new.
- **An agent is changing UI.** The agent can investigate precise findings, then open the screenshots to review the design.
- **A fix spans several steps.** Use a named journey to verify where a form, editor or recovery flow first departs from the expected result.

**Do not use vlint for:**

- **Logic.** If it can be tested without a browser, test it without one.
- **Restating the implementation.** Asserting `toHaveCSS("color", "rgb(…)")` or a class name proves that you wrote what you wrote. vlint asks what a person would ask instead: whether the text can be read, whether the control can be reached, and whether it fits.
- **Proving a live system works.** vlint closes the world on purpose. Smoke tests and monitoring against real services do that job. `vlint check --url https://…` against a deployment checks what the deployment *shows*, and the outside world stays closed even then.
- **Pixel baselines in CI, or coverage ledgers.** Rendering varies from host to host, so a baseline holds only where it was made ([design decisions](#design-decisions)). Snapshots in vlint live on your machine for the length of one change. CI runs `vlint check`, which has no baselines.
- **Cross-browser matrices.** vlint drives Chromium only. Use Playwright Test when WebKit- or Firefox-specific behaviour matters.
- **A full accessibility audit.** vlint reports what a person would trip over: unnamed controls, missing alt text, low painted contrast, and small tap targets. Run axe or a manual audit for the rest.

### Limits

- Browser checks run in Chromium on macOS and Linux. Native journeys require the toolchain and runner named by the project.
- It is not a full accessibility audit.
- Placeholder text is not checked for contrast yet.
- Contrast is read from painted pixels, so text close to a threshold can pass under one system's font rendering and fall short under another's.
- Pictures and contrast cover at most the first 12,000px of a page. vlint says so when a page is taller.
- When a page scrolls inside an element rather than as a whole, its pictures show that element's first screen, and vlint says so.

## For coding agents

The bundled vlint skill teaches Claude Code, Cursor, Codex and other coding agents how to lint rendered web UI, inspect layout findings in compact text, and replay user journeys. Copy [`skills/vlint/SKILL.md`](skills/vlint/SKILL.md) and its directory to where your agent reads skills. For example, Claude Code reads project skills from `.claude/skills/`.

```sh
mkdir -p .claude/skills
cp -R node_modules/@vaportown/vlint/skills/vlint .claude/skills/
```

When a project has `vlint.journeys.json`, start with `vlint map`. Use `vlint map --summary` to find shared commands and steps without images. In a trusted checkout, run `vlint walk <journey>` for one goal or name several together. Compare each checkpoint with the expected result and inspect the runner’s assertions. To add the first journey to a project, follow [Map and replay a user journey](docs/recipes.md#map-and-replay-a-user-journey).

For browser states:

1. Run `vlint look <state> --at phone`, read the findings and the outline, and fix what is wrong.
2. Run `vlint look` again to confirm. Run `vlint check` before handing off.
3. With named states, run `vlint snap` before a shared style change and `vlint diff` afterward.
4. Inspect the saved pictures when the report leaves a question, such as how a gradient looks. On tall pages, the `.full.png` capture and contrast checks cover the first 12,000 pixels.

Use the outline to find controls by role and name. The layout sketch gives their positions and sizes, and the report lists the pictures it saved.

When one faint colour is used in many places, a look names the first ten texts and counts the rest. On one public page, 235 of 237 findings were the same grey at 3.5:1: listing every one took 532 lines, and naming ten takes 83 ([#11](https://github.com/vaportown/vlint/pull/11)).

<details>
<summary>A look at a page with nothing wrong, trimmed</summary>

```
$ npx vlint look home --at desktop
home at desktop (1440×900)
http://127.0.0.1:57437/ — 200 — "Fixture — Home"
page 1440×1237, 3 requests, 1.1s

no findings

outline
  banner
    link "Fixture" → /
    navigation "Main"
      link "Tricky" → /tricky
      link "Broken" → /broken
      link "App" → /app
  main
    heading "A page with nothing wrong" [level=1]
    paragraph: This page is the control. Whatever vlint reports here is a false alarm, at any width and in either colour scheme.
    link "Open the app" → /app
    …
    heading "A form" [level=2]
    textbox "Email"
    checkbox "Send me news"
    button "Sign up"
  contentinfo
    …

layout
  header.top                        1440×65 at 0,0  sticky, 3 items in nav, 3 across
    nav "Main"                      192×40 at 1228,12  3 items, 3 across
  main "A page with nothing wrong"  960×1027 at 240,65  3 items in ul.cards, 3 across
    form                            920×176 at 260,836  3 items stacked
  footer                            1440×145 at 0,1092  3 items in nav, 3 across
    nav "Footer"                    1400×40 at 20,1117  3 items, 3 across

pictures: .vlint/look/home.desktop.png (first screen), .vlint/look/home.desktop.full.png (whole page)
```

</details>

## Setting up

vlint needs Node 22.18 or later and one of `playwright-core`, `playwright`, or `@playwright/test` in the project. To run the same receipt with Bun as the package manager, start in an empty directory. Bun installs the packages, and Node runs vlint.

```sh
bun add -d https://github.com/vaportown/vlint/releases/download/v0.10.0/vaportown-vlint-0.10.0.tgz playwright-core@1.65.1 &&
  bunx --no-install playwright-core install chromium &&
  bunx --no-install vlint look https://vapor.town/examples/receipt/ --at narrow,phone
```

### Migrate from ra

Remove `@hraness/ra` before installing `@vaportown/vlint` to avoid a conflict over the `ra` command. Update imports to `@vaportown/vlint` or `@vaportown/vlint/native`.

The `ra` command, `ra.config.*`, `ra.journeys.json`, and `RA_WALK_DIR` work with vlint. At the same directory level, vlint prefers files named for vlint. A legacy file writes to `.ra/`. When you rename the files, move any saved snapshots to `.vlint/`, update journey source paths, and adjust CI artifact paths.

### Upgrade vlint

To upgrade, give the new release's address the same way. npm replaces the old one: `npm install -D <new address>`. Bun stops with `DependencyLoop` while its lockfile names the old address, so remove vlint and add it again (`bun remove @vaportown/vlint`, then `bun add -d <new address>`), or change the address in `package.json` and run `bun install`.

`vlint look` also takes the address of a deployment:

```sh
npx vlint look https://example.com/pricing --at phone.dark
```

To name states, add `vlint.config.ts` at the project root:

```ts
import { defineConfig } from "@vaportown/vlint";

export default defineConfig({
  app: { command: "bun run dev --port {port}" },
  views: ["desktop", "phone", "phone.dark"],
  world: {
    allow: ["fonts.googleapis.com", "fonts.gstatic.com"],
    block: ["*.posthog.com"],
    replies: { "GET /api/me": { json: { name: "Ada" } } },
  },
  states: {
    home: "/",
    pricing: "/pricing",
    "inbox-empty": { url: "/inbox", world: { replies: { "GET /api/messages": { json: [] } } } },
    "inbox-down": {
      url: "/inbox",
      world: { replies: { "GET /api/messages": { status: 500, json: { error: "down" } } } },
      see: ["Something went wrong"],
    },
    "long-name": {
      url: "/settings",
      world: { replies: { "GET /api/me": { json: { name: "Wolfeschlegelsteinhausenbergerdorff" } } } },
    },
  },
});
```

Then:

```sh
npx vlint states                     # what this project names
npx vlint look inbox-empty --at phone
npx vlint check                      # exits 1 for unaccepted findings
npx vlint snap && $EDITOR app.css && npx vlint diff
```

Node strips the types from `vlint.config.ts`, so relative imports in it need their `.ts` extension, and it cannot use path aliases. [Recipes](docs/recipes.md) covers choosing states and views for each kind of app.

## In CI

Run `vlint check` in GitHub Actions or any CI pipeline to lint rendered layout and contrast on every pull request without maintaining baseline screenshots.

```yaml
- run: bun install --frozen-lockfile
- run: bunx --no-install playwright-core install --with-deps chromium
- run: bunx --no-install vlint check
```

A check groups repeated findings across views and reports the browser it used. Here is part of the report from the fixture site.

```
$ vlint check
vlint check — 23 states, 33 looks in 10.4s — http://127.0.0.1:58744

✗ noscript  /noscript
  contrast  "This line shows only when scripts are o…" has 1.9:1 contrast (#b9bdc7 on #ffffff); text this size needs 4.5:1.
            at p.faint "This line shows only when scripts are o…"
✗ broken  /broken
  cut-off       "Subscribe to updates" is cut off on the right by its own box (84px hidden).
                at button.button.cut "Subscribe to updates"
  covered       button "Pay now" is covered by span.veil; a click or tap on it would land on that instead.
                at button.button "Pay now"
  outside       The page asked api.example.com for data (GET https://api.example.com/v1/me); nothing in its world answers. Give api.example.com a reply, or list it under allow or block.
  page-scroll   The page scrolls sideways by 531px. Sticking out: div.too-wide "This box is 900 pixels wide whatever th…" (900px wide, ends 530px past the edge). [phone, phone.dark]
  …
✗ pinned  /pinned
  covered  button "Add to cart" is covered by p "Free shipping over fifty"; a click or tap on it would land on that instead.
  covered  p.cookies "This site keeps a cookie." covers 2 controls: button "Help", button "Chat".
           at button.help "Help"
…
✗ leave  /leave
  load     The page did not load, because a redirect from /leave sent it outside its world, to https://example.com/ (net::ERR_PROXY_CONNECTION_FAILED at http://127.0.0.1:58744/leave). The outside finding says more.
  outside  A redirect from /leave tried to take the page to https://example.com/, which is not in its world, and was stopped. The browser follows redirects by itself, so a reply for example.com cannot answer it. Give /leave a reply that does not redirect there, or list example.com under block to stop it quietly, or under allow to let it through.
…

✓ home
✓ tricky
…

57 findings in 13 of 23 states, with 3 notes. Look closer: vlint look noscript --at desktop
browser: Chromium 158.0.8127.18, playwright-core 1.65.0, ~/Library/Caches/ms-playwright/chromium-1254/…/Google Chrome for Testing
```

`vlint check --json` prints every look as data, for tools that want more than the exit code.

To verify a multi-step task in CI, run `vlint walk <journey>` on a runner that can run the project’s browser or native fixture. Upload `.vlint/walks/` as a build artifact to keep the checkpoint screenshots, assertions and replay logs for review.

## Reference

Find the command syntax and configuration for browser checks, network fixtures, responsive views and journey replay.

### Commands

| Command | What it does |
| --- | --- |
| `vlint look <state \| /path \| address>` | Looks at one state through its first view, or the views given with `--at`. Prints findings and paths to saved pictures. Shows the outline when it has entries and the layout when vlint detects page regions. `--in "<selector>"` narrows it to part of the page. `--then "<code>"` runs Playwright code first, with `page` in scope, and prints what it returns. `@file.js` reads that code from a file. `--full` removes the outline's line limit. Long names can appear abbreviated in either mode. |
| `vlint check [state…]` | Checks the named states through their configured views. Omit the names to select all states. Review any skipped states in the report. |
| `vlint snap [state…]` | Saves a snapshot of the named states before an edit. |
| `vlint diff [state…]` | Compares the named states with their snapshots after the edit. Reports views that lack a snapshot. |
| `vlint map [journey…]` | Read a project’s fixtures, actions, and expected results. Add `--summary` to see commands, distinct image counts, and steps without screenshots. Neither form runs project code. |
| `vlint walk <journey…>` | Run selected journeys once per command and directory. Use `vlint walk --all` to run all journeys in a trusted checkout. |
| `vlint states` | Lists the states this project names. |
| `vlint doctor` | Shows which browser vlint runs, starts it, and tries the closed world in it. |

Use `--json` with any command to print data. For browser commands, `--url <origin>` uses an app that is already running, or a deployment. `--allow <host>` lets the page reach that host during this run. `--config <file>` and `--jobs <n>` do what they say.

<!-- claim[vlint.exits] -->
A completed `vlint look` exits with `0` even when it reports findings. Use `vlint check` to fail CI with `1` for unaccepted findings in the states it checked. `vlint walk` exits with `1` if a replay fails or a declared checkpoint file is missing or empty.

Invalid arguments or configuration errors exit with `2`. Runtime errors, including app or browser startup failures, exit with `3`. On Ctrl-C, vlint closes the browser and stops the app, then exits with `130` (`143` for SIGTERM).

### Config

**`app`** says how to reach the app. It takes one of three forms:

- `{ command, ready?, env?, timeout? }` runs a shell command. `{port}` in the command is replaced with a free port, which is also set as `PORT`.
- `{ static: "dist" }` serves built files. It understands clean URLs and serves a 404 page if there is one.
- `{ url }` points at an app that is already running.

With `command`, the app runs in its own process group under a small keeper process. The keeper ends the whole group, background jobs included, when vlint finishes, when vlint is interrupted, and even when vlint is killed outright.

**`views`** lists what to look through:

- The built-in views are `desktop` (1440×900), `tablet` (820×1180, touch), `phone` (390×844, touch), and `narrow` (320×640, touch).
- A size such as `1024x768` also works.
- Any of these can be followed by `.dark`, `.light`, `.touch`, `.motion` (which leaves animations running), or `.forced-colors` (which uses system colors).
- Custom views are `{ name, width, height, touch?, scale?, scheme?, attrs? }`. `attrs` sets attributes on `<html>` before page scripts run and before settling, such as `{ "data-theme": "dark", "data-palette": "tokyo-night" }`.
- The default is `["desktop", "phone"]`.

**`world`** says what everything outside the app answers. Set it for the whole project and lay more over it for each state:

- **`replies`**: rules mapped to answers. A rule can be:
  - a path on the app: `"/api/items"`
  - a method and a path: `"POST /api/items"`
  - a full address: `"https://api.example.com/v1/**"`
  - a host: `"*.example.com"`

  `*` matches within one path segment and `**` matches across segments. The most literal matching rule wins. An answer is `{ status?, json?, body?, type?, headers? }`, where `body` is text or bytes, or a function of the request that returns one. vlint checks every rule and every fixed answer when it reads the config, and says how to write one it cannot use. An answer that a function returns is checked when it is returned.
- **`block`**: hosts or addresses to drop quietly, such as analytics.
- **`allow`**: outside hosts the page may really reach, such as a font CDN.
- **`upstreams`**: stand-in servers for what the app's *server* calls. When vlint runs `app.command`, each name gets a loopback address. Set the server’s API base URL to `{upstream.NAME}` in `app.command` or `app.env`. With `--url` or `app.url`, the running server keeps its own service addresses.

For each direct HTTP request, vlint tries a reply, then a block, then the app itself, and finally an allow rule. Anything else is stopped and reported as an `outside` finding. A deployment skips the reply step for its own paths.

The browser follows a redirect by itself, so routing sees only the first request. For a local app, put the reply on the address that redirects. A deployed app answers its own paths, so test the redirect with a local copy if you need to replace that response. When the browser stops a redirect to a host outside the run’s allow list, a matching `block` rule counts it as blocked without an `outside` finding. An unexpected hop produces an `outside` finding. It stops a hop by its host, so a hop goes through to an allowed host even when the allow rule names only some paths there, and to any path on the app, even one under `block`. The states of one run share a browser, so a host that one state allows is open to the others' redirects too. vlint reports each such hop as having gone through, and says why.

**`states`** are named entries. Each is a path, or an object with these fields:

- `url`, plus a one-line `note`.
- `world`, laid over the project's world.
- `storage`, `session`, and `cookies`: the starting localStorage, sessionStorage, and cookies.
- `clock`: the time the page believes it is.
- `ready`: a selector that must be visible before the state counts as reached.
- `steps(page, reached)`: actions that reach the state after the page loads.
- `see`: text that must be visible.
- `expect(page, reached)`: anything else that must hold; throw to fail.
- `status`: the response status this state is meant to have, when it is not a success.
- `views`: views for this state instead of the project's.
- `accept`: findings to accept for this state.
- `scroll`: whether vlint scrolls through the page, testing each control as it passes the middle of the screen. A state without steps is scrolled unless this is `false`. A state with steps is looked at where its steps leave it unless this is `true`.
- `live: true`: marks the state as safe to look at on a deployment.
- `javascript: false`: looks at the page with its scripts turned off, as a reader without JavaScript or a crawler sees it, `<noscript>` content included. Every check still runs. It is still a read-only page load, so it does not make a state local, and a run against a deployment may use it without `live`. With scripts off, `session` is not set, since no script could read it, and `see` cannot match text inside `<noscript>`; check that text in `expect` with a CSS locator. The browser refuses the page's scripts and script preloads then, and vlint does not report that.

A state with its own world or steps only makes sense on your machine. Against a deployment, `vlint check --url https://…` skips such states unless they are marked `live`, and `vlint look` refuses them.

Against a deployment, the deployment answers for itself: no reply rule stands in for it, though `block` still applies to its paths. Outside hosts stay closed unless they are allowed, so a check against a deployment shows exactly what the page depends on. It answers whether the deployment looks right, not whether the services behind it work. Give vlint the address the deployment settles on, since only that origin counts as the app: when it redirects to https or to `www.`, the page does not load, and the finding names the address to look at instead.

**`accept`** lists findings you have decided to live with: `{ finding: "contrast", match: "hero", why: "The hero text sits on a photo we test by hand." }`. A `why` is required, and it is printed wherever the finding appears. When every state is checked, `vlint check` names the accept entries that matched nothing, so stale ones get removed.

`tapTarget` defaults to `24`, `locale` to `en-US`, and `timezone` to `UTC`.

Use `settle` to set how long vlint waits for requests in milliseconds (default `5000`). Each late request gets the full interval.

Set `timeout` in milliseconds above zero and up to `2147483647` (default `30000`). Page loads, the `ready` selector, `steps`, `--then`, and `expect` each get that time. All the actions in `steps` share one timer. A long flow may need a larger `timeout`. Screenshots and waits for images or layout have [separate allowances](docs/findings.md#busy).

### The browser

vlint looks for Playwright in your project first, then beside vlint. It starts that version's Chromium in headless mode. Before launch, vlint performs these checks.

- It follows symlinks to resolve the executable.
- It rejects paths into an installed copy of Google Chrome.
- It requires the executable to stay in Playwright's versioned browser directory.
- It learns Playwright's default switches by pointing Playwright at a script that records the arguments without starting a browser.

It then launches with:

- a single `--disable-features` switch holding Playwright's list plus `PaintHolding` and `MacAppCodeSignClone`
- `--mute-audio`
- the closed world: a proxy that refuses everything, bypassed only for the app on its own port and for the allowed hosts; a host-resolver rule that lets no other name resolve; and WebRTC held to proxied connections, which that proxy refuses

After launch, vlint reads `Browser.getBrowserCommandLine` to verify the executable and required switches. The text reports for `vlint look` and `vlint check` end with the Chromium version, Playwright version, and executable path.

`vlint doctor` starts Chromium and tests the closed world. A temporary app must answer. The browser must block another local port, an IP address, an outside host, and a WebRTC connection.

vlint runs on macOS and Linux with playwright-core 1.58 or later. Its browser tests run on 1.58.2, 1.62.1, and 1.65.0.

### As a library

`defineConfig` is all most projects need. Scripts that drive a browser themselves can also use:

- `openBrowser`: the launch policy and its receipt
- `closeWorld`: the closed world's routing, applied to any `BrowserContext`. Launch the browser with the switches beneath it, so that what routing never sees is stopped too. `reachableHosts` returns `null` when a world lets every host through, and then there is nothing to close:

  ```ts
  const hosts = reachableHosts(worlds);
  const owned = await openBrowser({ args: hosts === null ? [] : closedWorldSwitches(origin, hosts) });
  ```

  Like Playwright, `openBrowser` closes the browser on SIGINT, SIGTERM, and SIGHUP, and exits on Ctrl-C. Pass `handleSignals: false` when your script handles those signals itself.
- `ruleProblem`: what is wrong with a rule, in words, or `null`
- `observe` and `inspectPage`: a look. When one browser serves several worlds, pass `observe` the same hosts as `reachable`, so that it knows which redirects the browser let through.
- `compareLooks`: a diff

## Design decisions

[How it compares](#how-it-compares) covers when to measure a page and when to compare screenshots. The decisions below explain which findings vlint reports and how you can reproduce them.

- **Contrast comes from painted pixels, not from CSS.** WCAG asks for 4.5:1, or 3:1 for large text ([SC 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)). Text often sits on something CSS names no single colour for, such as a gradient, a photo, a blur, or a shadow. [`tricky.html`](test/fixtures/site/tricky.html) has white text on a dark gradient, which reads well, and vlint must stay quiet about it. vlint reads the background across each whole line, reports the line only when three quarters of that background falls short, and prints the median ratio.
- **Small tap targets are reported only when crowded.** WCAG's minimum is 24 by 24 CSS pixels, and its exceptions include a target with enough room around it and a link in a sentence ([SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). vlint leaves the same two alone, and `tricky.html` holds both. `broken.html` has two 18 by 18 buttons side by side, and vlint reports them.
- **A 320px view is built in.** WCAG's reflow criterion asks that a page work at 320 CSS pixels wide without scrolling sideways ([SC 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)). A page can fit the 390px `phone` view and still scroll sideways at 320px, which the `narrow` view shows.
- **vlint waits for the page to settle.** In a study of 235 flaky UI tests from 62 web and Android projects, asynchronous waits accounted for about 45% ([Romano et al., Table IV](https://arxiv.org/pdf/2103.02669#page=3)).
  vlint looks for 200 ms of network quiet. With scripts enabled, it also looks for 120 ms without DOM changes. The `settle` interval limits how long it waits for each request.
- **Nothing runs inside your app.** vlint's predecessor asked an app to route its outside calls through a port, write adapters, and ship a second build. It carried 18,445 lines of source and 15,786 of tests ([From Direct to vlint](docs/from-direct.md)). vlint is about 6,000 lines, and a first look needs no config.
- **No pixel baselines in CI.** [Playwright's guide](https://playwright.dev/docs/test-snapshots) warns that rendering varies with the host's operating system, version, settings, hardware, power source, and headless mode. `vlint check` compares a page with rules, not with an earlier picture, so there is no baseline to store or approve. `vlint snap` and `vlint diff` keep their files in `.vlint/`, which ignores itself in git, for the length of one change.
- **Browser selection.** Pin Playwright and install its Chromium to choose the browser version. vlint checks the executable path and refuses installed Google Chrome.

## Verification

Each release on GitHub is immutable, with the packed tarball as its one asset, and GitHub records the asset's SHA-256. To check that a tarball came from a release:

```sh
gh release verify-asset v0.10.0 vaportown-vlint-0.10.0.tgz -R vaportown/vlint
```

<!-- watch[vlint.findings] -->
The browser suite runs the CLI against a [fixture site](test/fixtures/site). It checks that vlint reports planted problems in `broken.html` and accepts deliberate layouts in `tricky.html`.

In a clone, run `bun install` and `bun run check` to verify the build, unit tests, and documentation. Install Chromium with `node node_modules/playwright-core/cli.js install chromium`, then run `bun run test:browser`.

To report a false alarm or a problem vlint missed, [open an issue](https://github.com/vaportown/vlint/issues) with the page, or a small copy of it, and what vlint printed.

## FAQ

### How does vlint differ from screenshot-based visual regression testing?

A screenshot comparison can catch a missing shipping line on the fitted receipt. vlint can find sideways scrolling the first time you open it. [Choose a check for each question](#how-it-compares).

### Can I use vlint as an automated WCAG contrast checker in CI?

Yes. vlint captures the rendered page, then makes a second pass with transparent glyphs to sample the painted background. It compares the contrast with WCAG 2.2 SC 1.4.3 thresholds (4.5:1 for normal text and 3:1 for large text). Run `vlint check` to fail on contrast findings. Include the `narrow` view for WCAG reflow checks at 320px. [Review the limits](#limits) and test accessibility by hand too.

### How do I install vlint as a Claude Code skill?

vlint ships a ready-to-use skill at [`skills/vlint/SKILL.md`](skills/vlint/SKILL.md) that works with Claude Code skills, Cursor, and Codex. After installing the package, copy the skill directory into `.claude/skills/vlint` (`cp -R node_modules/@vaportown/vlint/skills/vlint .claude/skills/`). Claude Code can then run `vlint look`, `vlint check`, `vlint snap`/`vlint diff`, and `vlint walk` to inspect compact text findings and checkpoint screenshots while editing UI.

## Documentation

- [Recipes](docs/recipes.md): configure repeatable browser states, mock SSR upstreams, verify product examples and replay native or browser journeys.
- [Findings](docs/findings.md): how each visual lint rule measures layout, alignment, contrast and interaction problems, and how to accept a finding.
- [The skill](skills/vlint/SKILL.md): how a coding agent runs the visual linter on a rendered screen, reads findings and replays a user journey.
- [From Direct to vlint](docs/from-direct.md): vlint replaces [Direct](https://github.com/vaportown/direct), an earlier Hraness framework that also gave each state of an app its own URL in a fixture world. This page says what vlint kept, what it dropped, and why.

Everything here is also on [vaportown.github.io/vlint](https://vaportown.github.io/vlint/), with each page in Markdown and an [llms.txt](https://vaportown.github.io/vlint/llms.txt) for agents.

## Licence

MIT
