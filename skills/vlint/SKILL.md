---
name: vlint
description: Lint rendered web UI in Chromium and replay web or native user journeys. Use as a visual linter for CSS layout, overflow, clipping, vertical alignment, uneven gutters, full-bleed edge slivers, WCAG contrast, responsive views, dark mode, reproducible visual bugs, and checking a user flow before handing off a UI change.
---

# vlint

vlint is a visual linter that checks rendered web UI in Chromium and reports layout, alignment, contrast and interaction findings in words. A fixture can set the network replies, server upstreams, storage, cookies and clock. Browser checks save screenshots, and journey replays use the project’s test runner and keep its checkpoints for review.

## When to reach for it

- You changed something visual: CSS, a layout, a component, or text that might not fit.
- A state is hard to reach by hand: empty, failed, overflowing, signed out, or a date at midnight.
- A change could reach further than the place you edited, such as a shared component, a design token or a global style.
- Someone asks whether it works on a phone, or whether it can be read in dark mode.
- You need to review a user flow in order, including a recovery or cancellation path.

Do not use vlint to test logic, to restate the implementation, or to check that live services work.

## The loop

When the project has `vlint.journeys.json`, start with `vlint map`. Use `vlint map --summary` to inspect commands and steps without images. Read the fixture and expected results before running `vlint walk <journey>` in a trusted checkout. Pass several names to share replays with the same command and working directory. Open the checkpoint images in order and compare each with the expected result. Add `--json` to read the map or result as data.

1. `vlint states` lists the states the project names. Without a config, `vlint look http://127.0.0.1:3000/path` works on any running app.
2. `vlint look <state> --at phone` shows one state. Read the findings, fix them, and look again. Use `--at phone,desktop` or `--at all` when more views matter.
3. If the project names states, run `vlint snap` before an edit and `vlint diff` afterward. Inspect changes to layout, the outline, and findings.
4. Run `vlint check` on the named states before handing off. Exit `0` means the views checked had no unaccepted findings. Read the notes and any skipped states.

Run vlint through the project's package runner (`bunx --no-install vlint` or `npx vlint`). For browser checks, vlint looks for Playwright in the project first, then beside vlint. Install Chromium with that version of Playwright. vlint verifies the executable path and launch flags and refuses installed Google Chrome.

## Reading a look

```
broken at phone (390×844)
http://127.0.0.1:64156/broken — 200 — "Fixture — Broken on purpose"
page 921×1991, 7 requests, 2 stopped, 2.0s

16 findings
  cut-off       "Subscribe to updates" is cut off on the right by its own box (84px hidden).
                at button.button.cut "Subscribe to updates"
  covered       button "Pay now" is covered by span.veil; a click or tap on it would land on that instead.
                at button.button "Pay now"
  outside       The page asked api.example.com for data (GET https://api.example.com/v1/me); nothing in its world answers. …

outline
  main: …
    heading "Everything here is wrong" [level=1]
    button "Subscribe to updates"

layout
  main "Everything here is wrong"  390×857 at 0,65  10 items stacked
    section#cut                    350×48 at 20,220

pictures: .vlint/look/broken.phone.png (first screen), .vlint/look/broken.phone.full.png (whole page)
browser: Chromium 158.0.8127.18, playwright-core 1.65.0, …
```

- **The header** gives the address, status, title and page size. A page wider than the view means it scrolls sideways.
- **The findings** name the affected element and describe the problem. See the [rules for this release](https://github.com/vaportown/vlint/blob/v0.9.1/docs/findings.md) for the measurements behind each finding. When one faint colour is used in many places, vlint names the first ten texts and counts the rest. Fix the colour where it is defined, then look again.
- **Notes** say what a look had to leave out, such as the part of a very long page below its first 40 screens. `vlint check` prints them under their state, passing or not, and counts them in its last line.
- **The outline** summarizes Playwright's accessibility snapshot. Use roles and names to find controls and review heading order. vlint can shorten names and group repeated items. To check what a screen reader announces, test with that screen reader.
- **The layout** lists boxes with their sizes and positions in CSS pixels, with how the children of each are arranged. Check alignment, wrapping and stacking here.
- **The pictures** are for what words cannot carry, such as a gradient, an illustration or whether something looks right at all.
- **Exit codes.** A completed `vlint look` exits with `0` even when it prints findings. `vlint check` exits with `1` for unaccepted findings. A failed `vlint walk` replay also exits with `1`. Invalid arguments or configuration errors exit with `2`, and runtime errors exit with `3`.

`--json` prints the report as data. `--in "<selector>"` narrows a look to part of the page. `--full` removes the outline's line limit. Long names can appear abbreviated in either mode.

## Getting to a state

Prefer a named state in `vlint.config.ts`, so the next look is one command:

```ts
"projects-empty": {
  url: "/projects",
  world: { replies: { "GET /api/projects": { json: [] } } },
  see: ["No projects yet"],
},
```

- Name states after visual risks: typical, empty, overflowing, failed. Do not name one for every route.
- For direct HTTP requests to the app, vlint checks replies and then blocks before asking the app. On a deployment, vlint skips replies for the app. For other hosts, choose a reply, `block`, or `allow`. An `outside` finding names the unexpected host.
- A reply cannot answer where a redirect leads, because the browser follows redirects without asking. When an `outside` finding says a redirect was stopped, give the address that redirected a reply.
- An error status that the world is told to give is the state itself. vlint reports how the page handles it, not the error.
- For calls made by the app's server, use `upstreams` and pass `{upstream.NAME}` to the app in `app.env`.
- `storage`, `cookies` and `clock` set up the rest. `steps(page)` clicks through to a state after the page loads.
- `javascript: false` looks at the page with its scripts off, as a reader without JavaScript or a crawler sees it. Every check still runs. It is still a read-only page load, so a run against a deployment may use it without `live`. `see` cannot match text inside `<noscript>`; check that text in `expect` with a CSS locator.
- A look never hangs the run. Steps, an `expect` or vlint's own checks that take longer than the project's `timeout` (30 seconds by default) end the look with a `steps`, `expect` or `busy` finding, and the next look runs. A state's steps are timed as a whole, so a long flow may need a larger `timeout`; vlint's waits for the page to settle and for its images come on top of it.

For a one-off interaction, use `--then`. It runs Playwright code with `page` in scope before the look and prints what the code returns:

```sh
vlint look checkout --at phone --then "await page.getByRole('button', { name: 'Pay' }).click()"
```

## Do not

- Do not accept a finding to make `vlint check` pass. Fix it. `accept` is for findings that are true and fine, and it needs a `why`.
- Do not `allow` an API to silence an `outside` finding. Give it a reply instead. `allow` is for fonts and CDNs that the page really needs.
- Do not commit `.vlint/`. It holds pictures and snapshots for this machine, and it ignores itself in git.
- Do not compare pictures in CI. `vlint check` is the CI step, and it needs no baselines.
- Do not read every picture. Read the findings and the outline first, and open a picture only for what they cannot say.

When `vlint doctor` says the browser is missing, install it with the project's own Playwright: `bunx --no-install playwright-core install chromium` or `npx playwright-core install chromium`.
