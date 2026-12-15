# Findings

Every finding is a sentence: what is wrong, which element, and by how much. Each one carries a `kind`, a `message`, a short description of the element (`where`) and a CSS selector for it (`selector`); `--json` prints all four.

vlint's first duty is to stay quiet on pages that are fine. Each check below lists what it deliberately leaves alone. A false alarm on a correct page is a bug in vlint: please report it with the smallest page that shows it.

Nothing behind an open modal dialog is judged. Behind a `<dialog>` opened with `showModal()`, or one marked `aria-modal="true"`, that is everything outside it. Some component libraries leave `aria-modal` off and shut the rest of the page out with `inert` or `aria-hidden="true"` instead. Behind a dialog like that, what is shut out is left alone, and what stays open, such as a toast, is still judged.

`vlint check` folds the same finding at several views into one line and names the views only when it does not show at all of them: `[phone, phone.dark]`.

## Layout

### `page-scroll`

The page scrolls sideways at this view. The message names up to three elements that stick out past the right edge, with how far.

- Measured against the layout viewport, so a touch view that zooms out to fit a too-wide page is still caught.
- Fixed-position elements are not blamed.
- Not reported when `vlint look --in` narrows the look to part of the page.

### `cut-off`

Text or a control is clipped by a box with `overflow: hidden` or `clip`, so part of it cannot be seen or reached.

- Left alone: an ellipsis (`text-overflow` other than `clip`) and a line clamp (`-webkit-line-clamp`), which are clipping on purpose.
- Left alone: spaces kept as typed (`white-space: pre-wrap` and the like) that hang past the end of a wrapped line. They take room there but draw nothing; only letters count.
- Left alone: anything past an edge of a box that scrolls, since it can be scrolled into view, even where a box inside it hides its overflow at other edges: a line cut short with an ellipsis, in a panel whose list runs past the bottom of the screen, is cut off only on its own sides.
- A control pushed past a side that does not scroll is cut off however little of it still shows, such as an icon with only its last pixels inside the page.
- Left alone: screen-reader-only text: tiny and clipped, or clipped to nothing by `clip` or `clip-path` at any size, as a skip link is until it has focus.
- Left alone: text inside a picture (`role="img"`), which is read as one image by its label, unless the picture holds a link, a button or anything else that Tab reaches.
- A box that is scaled up or down is measured as drawn, in the same coordinates as the text in it.

### `spill`

Text runs out of its box: past the right or left edge, or below the bottom, without being clipped. Usually a long word, a fixed height, or a flex child that cannot shrink.

- Left alone: text inside a box that scrolls or hides its overflow between the text and the box; clipping there is `cut-off`'s business.
- Left alone: spaces kept as typed that hang past the end of a wrapped line, as under `cut-off`.

### `overlap`

Two pieces of text are painted on top of each other in the same layer.

- Text on a different surface does not count: inside an absolutely positioned, fixed or transformed box, or a box with its own background. Neither does text nested inside the other, or text inside a picture (`role="img"`) that holds nothing Tab reaches.
- Only what a line's boxes show of it counts: the rest of a line that an ellipsis or a box that hides its overflow cuts short lies over nothing. A line scrolled out of a scroller's sight still counts against text in the same scroller, which scrolls with it and meets it there, but not against text outside that scroller.
- At most five pairs are reported per look.

### `off-center`

An icon or symbol sits higher or lower than the middle of the line of text beside it, or a single-line framed box holds its text closer to the top or bottom edge than the middle.

- Both the font's layout box and the capitals above the baseline count as the middle of a line, so flex centering and optical alignment both pass. For an icon font, the painted glyph itself is measured when it fills its cell.
- Left alone: two pieces of ordinary text at different sizes, which share a baseline; superscripts, subscripts, code and math; icons placed at the top or bottom on purpose (`vertical-align` of `top`, `bottom`, `super` or `sub`); and positioned overlays.
- Left alone: in a flex or grid row whose text wraps onto two or more lines, an icon aligned with the first line, with the top of a tall callout, or with the middle of the whole block.
- Single-line box centering applies only to compact closed boxes (with a background or both top and bottom borders) that hold one horizontal line of text, not to underlined headings, tables, lists or multi-line cards.

### `uneven-gutter`

A compact framed bar (such as a navigation or footer bar) sits between two painted surfaces with noticeably unequal vertical gutters above and below it—typically because a bottom margin on the section above and top padding or margin on a grid or flex wrapper do not collapse.

- Applies only to compact horizontal framed bars (`28px` to `120px` tall) sandwiched between two visually distinct painted surfaces with gutter-sized gaps (`4px` to `48px`) and no visible text sitting inside either gap.
- Fires only when the asymmetry is visually clear (at least `4px` and a `1.35×` ratio) **and** either two separate elements add spacing on the larger-gap side across a non-collapsing boundary or the smaller gap matches an established stack rhythm of three or more equal gutters.
- Left alone: wide section breaks (more than `48px`), bars flush against one edge (`< 4px`), transparent wrappers, and deliberate single-source asymmetric margins without an established stack rhythm.

### `edge-sliver`

A full-bleed surface at the bottom of the page stops `2px` to `32px` short of the document edge, leaving a thin strip of `body` background underneath (commonly caused by stray `body { padding-bottom }` or trailing margin below a full-bleed stage).

- Applies only on full-page looks (not `--in`) when the bottom-most painted surface spans the full viewport width, is at least `80px` tall, has no visible text or controls beneath it, and the trailing sliver comes from padding or margin.
- Left alone: inset cards with side gutters, full-bleed bands flush to the bottom edge, and pages with footer text or wider breathing room below the surface.

### `band-alignment`

A header, footer, or compact framed chrome bar breaks the horizontal gutter rail established by the other framed page bands (for example, panels and header inset `10px` from the sides while the footer is capped at a narrower `max-width` or stretches full-bleed without the side gutter).

- Applies only on full-page looks when at least two centered page bands establish a consistent side gutter (`4px` to `48px`) and a chrome bar's side inset differs by at least `6px`.
- Left alone: full-bleed sites (`0px` inset), centered narrow articles framed by a matching full-bleed header and footer, and pairs of chrome bars that share the same inset.

### `floating-footer`

On a short page that fits within one screen, the page `<footer>` (`contentinfo`) ends far above the bottom of the viewport, leaving a large expanse of empty page canvas beneath it.

- Applies only on full-page looks when the document does not scroll, content sits above the footer, nothing visible appears below it, and the empty space below is at least `140px` and `18%` of the viewport height.
- Left alone: scrolling pages, footers nested inside `<article>`, `<section>`, `<main>` or dialogs, and footers near the bottom edge.

### `detached-heading`

A heading inside a horizontal flex or grid header row is pushed far below the top of companion text beside it by bottom alignment (`align-items: end` / `flex-end` or `align-self: end`), leaving an awkward empty hole above the heading and tearing it away from any eyebrow label directly above.

- Fires only when bottom alignment drops the heading at least `48px` below a side-by-side sibling whose own text starts near its top edge.
- Left alone: top-, center-, or baseline-aligned headers, stacked columns, and bottom-aligned titles beside images or illustrations without top text.

### `sticky-gap`

A sticky or fixed top header or navigation bar sits `3px` to `48px` below the top edge of the viewport without an opaque top shield, so scrolled page content slices through and peeks above the bar.

- Measured during `vlint`'s scroll pass by hit-testing the gap between `y = 0` and the top of the sticky bar once the page has scrolled.
- Left alone: top bars flush at `top: 0`, floating top bars wrapped in or masked by an opaque top rail, non-scrolling pages, and narrow floating pills.

### `covered`

Something sits over the centre of a control, so a click or tap there would land on that instead. vlint hit-tests each control in view while it scrolls through the page.

- Left alone: a label covering its own input; checkbox, radio, file and range inputs, which custom controls often draw over on purpose; and controls that are nearly transparent.
- Left alone: controls under an open dialog or popover, a menu, listbox or dialog that floats over the page (positioned absolute or fixed), or the panel that an expanded control has opened. Covering them is what it is there for. A menu bar or a list that is part of the page is judged like anything else, and so is a panel that holds its own expanded control, such as a sidebar with the button that hides it.
- Left alone: a skip link clipped to nothing until it has focus, and a control scrolled out of sight inside a box it is laid out in, which hides it there. A fixed control escapes the boxes around it, so they never hide it.
- A state with steps is looked at where its steps leave it, without scrolling (see `scroll`). There a control under something that stays put while its box scrolls, such as a sticky header or a bar docked over a list, is left alone when scrolling that box could bring it clear, as it would in a look that scrolls. A control that stays put itself, such as a fixed chat button under a cookie bar, is never brought clear, and neither is anything on a page that hides its overflow, as a page does under an open dialog. Something fixed inside a transformed box moves with that box, so it does not stay put.
- An overlay is named as a whole, not by the paragraph inside it that happened to be hit.

## Reading and reaching

### `contrast`

Text is too pale against what is really behind it, by the WCAG AA ratios: 4.5:1, or 3:1 for large text (24px, or 18.66px bold).

vlint photographs the page twice, once as it is and once with every glyph made transparent (including SVG `<text>` and `<tspan>` fills). The second picture is the true background under each line of text, whatever painted it: a gradient, a photo, an overlay or a blend. Contrast is computed from those pixels, so it is right where CSS-based checkers have to guess, including near-invisible dark-on-dark text and inline SVG chart labels. The glyphs are hidden by a stylesheet that the page's Content-Security-Policy does not govern, so a strict policy neither keeps them showing nor logs an error of vlint's.

- Left alone: text under an open popup that paints a background, text under a nearly opaque cover (90% or more), and the part of a line that its scrolling box shows none of. A fainter veil, a frame, a shadow or a decorative picture over text lets the text show, so its contrast is still measured.
- Left alone: HTML text inside a picture (`role="img"`) that holds nothing Tab reaches, whose look is the picture's business. SVG `<text>` and `<tspan>` labels inside an `<svg aria-hidden="true">` or `<svg role="img">` chart are still checked for contrast unless hidden or wrapped inside an outer HTML `role="img"`.
- On touch views, both pictures keep the layout for a finger that vlint measured, although the browser matches a mouse while it photographs beyond the screen.
- Left alone: text off the screen where a fixed layer lies, as it does when steps leave the page scrolled or a fixed layer is moved off the screen. The pictures paint the layer there, although the screen never shows it over that text.
- One faint colour is often used in many places, and each text that uses it is a finding. The printed report names the first ten texts that share the same colours and counts the rest, so that one colour does not bury the other findings. The count of findings, the exit code and `--json` leave none out.

### `small-target`

On touch views, a control is smaller than `tapTarget` (24px by default) **and** another control is close enough to hit by mistake.

- Left alone: a small control with room around it, and a link inside a sentence, which is as tall as its line, even in a span of its own.
- A control's area takes in what it holds, such as a transparent input laid over a small label, since a tap there reaches it. It does not take in text kept for screen readers, the part a box inside it hides, or what floats clear of it, such as a tooltip. A control on a fixed layer moved off the screen, such as a skip link until it has focus, is not a target, unless a scroller on that layer, such as a full-screen menu, can bring it onto the screen.

### `combobox`

An expanded listbox picker refers to a missing or inaccessible popup. If it identifies a highlighted option, that option must belong to the popup and be exposed to assistive technology. The check follows portalled lists and groups linked with `aria-owns`. A picker can open with empty results or with no highlighted option. Add a state that leaves the list open after typing and pressing an arrow key to check keyboard focus after filtering.

### `panel`

An expanded button or selected tab names one panel in `aria-controls`, but that panel is missing or hidden from assistive technology.
For example, open a menu in `steps` and leave it open. If the button says `aria-expanded="true"` after the menu disappears, vlint names the button and the missing panel.

The panel can live elsewhere on the page. vlint skips collapsed buttons, inactive tabs, and controls that name several targets.

### `no-name`

A control has no accessible name, or an image has no `alt` attribute.

- A decorative icon marked `aria-hidden="true"` cannot name its button. A hidden label the button names with `aria-labelledby` can.
- Images with `alt=""`, `role="presentation"` or inside `aria-hidden="true"` are decoration and are fine.
- Controls inside `aria-hidden="true"` that are out of the tab order (`tabindex="-1"`) are never announced, so they need no name either; the outline leaves them out too. One that Tab still reaches is reported, since a screen reader lands on it with nothing to say.
- Controls that render through a shadow root or a slot are not judged, since their name may live there.

## Content

### `image`

<!-- claim[vlint.image] -->
vlint checks visible images for failed loads. For stretching, it compares the displayed aspect ratio with the natural one when `object-fit` is `fill`. A difference greater than 8% triggers a finding. Both content dimensions must exceed 24px. The stretch check skips `.svg` URLs and SVG data URLs.

### `blank`

Nothing is visible: no text, picture or control.

### `document`

The page has no title. On touch views, the page has no `<meta name="viewport">`. Or the response status is 400 or higher, or not the `status` the state says it should have. A page that is not HTML, such as plain text or JSON, is not asked for a title or a viewport; a note says what it is. A web page served as plain text is a finding, since the browser shows its markup instead.

### `error-overlay`

<!-- claim[vlint.overlay] -->
During a full-page check, vlint looks for a Vite, Next.js, or webpack dev-server error overlay in the DOM. It reports the overlay even if CSS hides it. The finding includes the error text when available.

## Behaviour

### `console`

The console logged an error, or an exception went uncaught. Repeats are counted.

### `request`

A request failed or answered 4xx/5xx. An error the world was told to give is the state you asked for, not a finding. A reply function that throws is one, since the world itself is broken; the page gets a 500 and the message carries the error. So is a reply for an address that the page reaches only through a redirect: the browser follows redirects by itself and never asks for it. Give the reply to the address that redirects. Against a deployment no reply stands in for the deployment's own paths, so there the message suggests blocking that address instead. In a state with `javascript: false`, the browser refuses every script the page asks for, preloads included, and names the refusal `csp` though no policy is involved; vlint leaves those out. Anything else a policy refuses is still reported.

### `outside`

A request left the app and nothing in the world answers it. The page asked an outside host for something without a matching rule. Give the request a reply or list the host under `allow` or `block`.

If the app’s server called a stand-in without a matching reply, look for the upstream name, method, and path. Add the missing reply to that state’s `upstreams`.

For a redirect, the message names the address that redirected. A local app can use a reply there. A deployed app answers its own paths. vlint stops a redirect by its host, so some hops go through: to an allowed host at an address its rule leaves out, to a path on the app that is under `block`, or to a host that only another state allows, since the states of a run share one browser. The message then says that the request went through, and why. A hop counts as stopped only when the closed world stopped it, since the browser lets through only the app's own address and the hosts the run allows; one it let through that then failed, such as at a port where nothing listens, is reported as going through. On a deployment, a redirect to the same site at another address, on https or with or without `www.`, is stopped like any other. When it took the page itself and the page did not load, the message says to look at that address instead; for anything else, it gives the usual advice to list that address under allow or block. Hops that went through are reported first, apart from the ones that were stopped.

### `load`

The page did not load: a network error, a timeout, or a navigation the closed world stopped. When a redirect of the page failed, the message says where it led: to a host the world blocks, to an address whose reply the browser could not use (the `request` finding says more), outside the world (the `outside` finding says more), or to the same site at another address, which it says to look at instead. A redirect that the world let through and that failed by itself is reported as failing.

### `busy`

<!-- watch[vlint.busy] -->
**Open request.** A request stayed open for the entire `settle` interval (5 seconds by default). A late request gets the same time. Give a long poll a reply in the world or block it. vlint skips the wait for the tab icon but checks its response. When a new document loads, vlint stops waiting for requests from the previous one.

<!-- watch[vlint.busy] -->
**Timeout.** The message names the operation that timed out. The project's `timeout` defaults to 30 seconds. Screenshots and waits for images or layout have their own time allowances. vlint reports earlier findings and continues with the next look.

<!-- claim[vlint.busy] -->
**Page size changed.** Before checking text contrast, vlint compares the document width and height with the dimensions it measured. If either differs, vlint repeats the measurement once and refreshes the outline and any requested screenshot. Your steps and assertions run once. If the size changes again or vlint cannot verify the final layout, it reports `busy` and skips contrast. If your page replaces a loading screen, set `ready` to a selector that appears with the content.

### `expect` and `steps`

A state's `ready` selector never showed, a `see` text is not visible, its `expect` threw, or the `--in` selector matched nothing (`expect`). Its `steps` threw, or the `--then` code threw (`steps`). These are your own checks, and the message carries your error.

Steps, `--then` code or an `expect` that has not finished within the project's `timeout` (30 seconds by default) is reported the same way. Steps and `--then` code are timed as a whole, so a long flow may need a larger `timeout`. The look stops there, its browser context is closed, and the run goes on with the next look.

## Accepting a finding

Some findings are true and fine: a decorative hero whose text is tested by hand, a third-party widget you cannot change. Accept them in the config with a reason:

```ts
accept: [
  { finding: "contrast", match: "hero", why: "The hero sits on a photo; checked by hand per release." },
  { finding: "console", match: /ResizeObserver loop/u, why: "Chromium noise from a library we do not control." },
],
```

`match` is text or a pattern the finding's message or element must contain. Without it, every finding of that kind is accepted, which is rarely what you want. Accepted findings still print, with their reason, but do not fail `vlint check`. When every state is checked, `vlint check` names the accept entries that matched nothing, so they do not outlive the problem.
