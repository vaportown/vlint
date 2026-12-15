<!-- hraness-vapor:start -->
## Working on Vapor

Before changing Vapor, read the original project requests, full conversations, notes, and reviews you have permission to use. Keep private material local. Treat history as evidence. Give the most recent direction the most weight. State what the person wants to accomplish in their words and name any gaps in the evidence.

Question the model behind the problem. Compare different approaches with the same example, including what you can remove or reuse. Check primary sources where the choice depends on them. Coordinate with active work. Keep each fact in one place.

Prove the smallest useful change from start to finish before extending it. Try an interruption and a bad input. For a screen, use it from a fresh start at narrow and wide sizes. Check what people can see and do while data changes. Measure before and after. Lead with the result, show the evidence, and say what remains untested.
<!-- hraness-vapor:end -->

# vlint

vlint is a visual linter that measures rendered web UI in Chromium with controlled fixtures and replays web and native journeys through project test runners. The README introduces it and `docs/` has the reference.

## Setup and checks

- Node 22.18 or later runs vlint, because it strips the types from `.ts` files. Bun installs packages and runs scripts, but never runs vlint itself; `src/cli.ts` refuses to.
- `bun install`
- `bun run check` runs the type check, the unit tests and the build, then starts the built CLI. Run it before every push.
- `bun run test:browser` runs the real CLI against `test/fixtures/site` in a real browser. It needs Chromium for the pinned playwright-core: `node node_modules/playwright-core/cli.js install chromium`. Run it after any change to `src/`. On a shared machine, run it through the machine's scheduler, not alongside other browser work.
- `cd test/fixtures/site && node ../../../src/cli.ts look broken --at phone` shows what the fixture prints.

## Review documentation with Cumulus

Use [Cumulus](https://github.com/vaportown/cumulus) 0.16 or later to trace changes to the README, guides, and skill.

<!-- watch[review.commands] -->
```sh
cumulus affected --since origin/main --selectors
cumulus coverage --since origin/main --fail-on-loss --fail-on-exclusion --candidates
cumulus candidates --uncovered
cumulus explain vlint.journeys
cumulus chunks vlint.journeys --jsonl
```

<!-- watch[review.commands] -->
After moving a paragraph, compare it with the pull request base. Replace `origin/main` with the base commit if they differ. The coverage command exits 1 when surviving words lose their last claim or a tracked document leaves the registry at the same path or in an exact, unambiguous move. Stage new paths first. Read both locations before moving a marker. Check repeated text against the diff. Inspect `unregistered` even on success. A deleted or renamed path can appear there without a gap. A candidate points to a term that an unmarked edit added or removed. Check both revisions. A candidate alone leaves the exit code at 0.

1. Substitute each affected ID in the last two commands. Compare the passages with the named sources. Each `sources[N]` identifies an entry in that claim's `sources` array, counting from zero. Distinguish the skill in this checkout from the copy in a published tarball.
2. Test each selector in [cumulus.tests.json](cumulus.tests.json). Pair a change that should reopen a review with a nearby edit that should leave it alone. Use `"kind":"document"` to change a qualifier beside a quote. Test the source separately when a file serves both roles, as `docs/findings.md` does. Use `expectBroken` to distinguish a failed requirement from a changed value. Run `cumulus test --json` and compare the exact IDs.
3. Verify each changed or overdue claim. For the recipe, run `node --test test/journeys.test.ts`. It reads the example as data and runs `map` in a temporary directory. Never execute a replay command copied from documentation. For browser observations, use the pinned browser and record its version.
4. Run `cumulus record ID supported --evidence "Revision, command, and observed result" > review.next.json` with your findings. Inspect the diff before replacing `cumulus.reviews.json`. Redirecting over the input erases it.

<!-- watch[review.commands] -->
Try two edits without changing the file. The guide requires both image names in order. The first probe renames an image, reports `broken  vlint.journeys`, and exits 0. Rewording the expected result leaves the review alone, so the second exits 1.

<!-- watch[review.commands] -->
```sh
step=/journeys/find-the-journey-recipe/steps/1
cumulus probe vlint.journeys.json --pointer "$step/image" --value '"02-recipe.webp"'
cumulus probe vlint.journeys.json --pointer "$step/expect" --value '"The recipe opens at its heading."'
```

CI runs `cumulus test` and `cumulus check --require-reviews --summary`. On pull requests it also checks for lost coverage and excluded documents against the base commit. A selector test measures which reviews reopen. The review records explain what you verified.

<!-- watch[vlint.legacy] -->
Test a migration from `ra` in two steps. After you rename the config, `snap` writes to `.vlint/base/`. With only `ra.journeys.json`, replays write to `.ra/walks/`. Add the new map beside it and look for `walk.json` under `.vlint/walks/`. Run `node --test --test-name-pattern 'legacy projects' test/journeys.test.ts` to try both steps.

## User journeys

From the repository root, `node src/cli.ts map` lists each goal, starting fixture, action and observable result. Build the site with `bun run site`, then run `node src/cli.ts walk find-the-journey-recipe` in the shared browser lane. Inspect its checkpoint images when reviewing the documentation experience. For another project, put its own fixture and replay command in a root `vlint.journeys.json` and tell agents how to find the map in that project’s instructions.

## Code

- `src/cli.ts`: the command, its help and its exit codes.
- `src/config.ts`: `vlint.config.ts`, views and states.
- `src/app.ts`: starting or serving the app, and the keeper process that stops all of it.
- `src/world.ts`: the closed world (routing, the browser switches beneath it, the trial `vlint doctor` runs, upstream stand-ins).
- `src/browser.ts`: the only place a browser is launched, plus the receipt.
- `src/run.ts`: one session (the app, the stand-ins and one browser) and the looks it runs.
- `src/observe.ts`: one look at one state through one view.
- `src/inspect.ts`: the checks that run inside the page.
- `src/contrast.ts`, `src/outline.ts`, `src/diff.ts`, `src/png.ts`, `src/report.ts`: contrast measurement, the outline, snapshots and diffs, PNG handling, and the printed text.

## Rules

- **No runtime dependencies.** `playwright-core` is an optional peer that comes from the project being looked at. Keep it that way.
- **Quiet on correct pages.** Every finding kind has a planted case in a browser test, most of them in `test/fixtures/site/broken.html`. Every deliberate pattern that looks like a problem but is not one (ellipsis, line clamp, scroller, drawer, screen-reader text) sits in `tricky.html`, which must stay clean. A new check needs both, plus a browser test.
- **Findings are sentences.** Each names the element and says by how much it is wrong. Write it for an agent that will act on it, and keep CSS jargon out unless it is the fix.
- **One launch path.** Only `src/browser.ts` starts a browser. Its policy is covered by unit tests: the provisioned Chromium only, never an installed Chrome; one merged `--disable-features` that includes `PaintHolding` and `MacAppCodeSignClone`; `--mute-audio`; and a verified command line.
- **The world stays closed.** An unmatched direct HTTP request to an outside host produces an `outside` finding, including against deployments. Redirects can reach hosts allowed by another state in the run. A stopped hop that matches `block` counts as blocked without an `outside` finding. Keep the `leave`, `detours`, and closed-world browser tests and the trial in `vlint doctor`.
- **Public repository.** Docs and examples describe kinds of product in general terms. Do not name or describe private products that use vlint, or include their data.

## Site

Use the [Vapor README guide](https://github.com/vaportown/.github/blob/main/README_GUIDELINES.md#keep-readmes-and-vaportown-aligned) for the opening and first example. Keep a copyable [Ask your agent](https://github.com/vaportown/.github/blob/main/DOCUMENTATION_GUIDELINES.md#offer-a-copyable-agent-prompt) request beside the manual setup steps. After a shared section changes, [update the website from the merged README](https://github.com/vaportown/vaportown/blob/main/docs/engineering/content-review.md#update-a-developer-guide). Compare the share card with the opening when the title changes.

- The canonical documentation site lives at https://vapor.town/vlint/ (built in `vapor.town` and mirrored by `site/` from the README, `docs/` and `skills/vlint/SKILL.md`). GitHub Pages redirects to https://vapor.town/vlint/.
- `site/pages.ts` places each README section on a page, on the landing page, or nowhere. The build stops on a section it does not place, so a pull request that renames or adds a README heading changes `site/pages.ts` too.
- The README's first lines are the site's first screen. The line in bold is the tagline, the landing page's heading. The paragraph under the badges is the definition: the landing page's lead and description, and llms.txt's summary. `package.json` uses the same description. `test/site.test.ts` checks all three.
- Each docs page opens with a sentence that works as its search description. The sitemap lists the canonical HTML pages and `llms.txt` lists their Markdown copies.
- The README's first picture is drawn on the site from `site/figures/flow.html`, which its PNGs are also rendered from. After changing the figure, run `bun run figures` (on a shared machine, through its scheduler's browser lane) and commit the PNGs it writes.
- vlint is always written in lower case, so the site never sets copy in capitals; capitals are for its own words. The site test checks this.
- `bun run site` builds into `site/dist`. `bun run test:site` builds again into a temporary folder and checks every link, fragment, heading and Markdown copy, and `bun run check` runs it. `cd site && node ../src/cli.ts check` looks at every page with vlint itself, through the browser lane on a shared machine.
- The Pages workflow publishes `main` whenever the README, `docs/`, `skills/`, `site/`, `.github/media/` or `package.json` change.

## Delivery

- Work on a branch and open a pull request to `main`. The `Required` check must pass. Squash-merge it.
- `dist/` is never committed. The release workflow builds it.
- To release, bump `version` in `package.json` and `CITATION.cff` together. Update both install commands and `gh release verify-asset` in `README.md`. A unit test compares each version with the package. Before tagging, inspect a local `npm pack --ignore-scripts` tarball and record it as a candidate in Cumulus. Once CI passes on `main`, `auto-tag` tags the version and `release` publishes an immutable GitHub release with the packed tarball as its one asset. GitHub records the SHA-256 of the asset.
