---
name: mock-loop
description: 'Use when the owner wants to pick a look or a motion from options before anything is built, in any project: "mock this", "show me variants", "ideation", "try 5 versions", a new screen, animation, transition, haptic pattern or page section to sign off. Produces one static HTML page of animated device frames and a decisions.md that becomes the spec. Do not use when the design is already decided and the work is building it, or for store screenshots and marketing videos.'
---

# Mock loop: animated variants in one HTML page, owner picks, repeat

The owner decides by looking, not by reading. One round is: show a page of variants, get a one-line answer ("A3, B2 but faster"), rewrite the page, show it again. A round should take you minutes. The page is throwaway; `decisions.md` is the product.

Hard limits: one file `<mocks>/<group>/index.html` plus `decisions.md` next to it. No build step, no npm, no server, no app code, no simulator, no commit, no subagents.

`<mocks>` is where the project keeps mocks (`mocks/ideation/`, `mocks/`, `design/`; the project's CLAUDE.md or AGENTS.md may name it). None yet: create `mocks/`.

## Start

1. Read `<mocks>/MOCK-LOOP.md` if it exists: the project's frame styles, background, theme file and the owner's taste for this product. It overrides the defaults here.
2. Spend at most 5 minutes on the real product so the mock is not misleading: its theme file (colours, fonts, radii, the primary button), the screen you are replacing, and any sibling `<mocks>/*/decisions.md` that owns something you show. Take values from those files; point to them in your spec instead of copying them as your own.
3. Copy `template.html` from this skill to `<mocks>/<group>/index.html`. Set `W,H` in the script to the target (phone 390x844, iPad 820x1180, desktop viewport). Put the product's font link, base frame style and classes (card, primary button) in the marked places. A photo background goes in once as base64 in CSS:
   ```
   python3 - <<'EOF'
   import base64; p='<mocks>/<group>/index.html'; s=open(p).read()
   open(p,'w').write(s.replace('background:#f4f1ec','background:#f4f1ec url(data:image/webp;base64,'+base64.b64encode(open('<image>','rb').read()).decode()+') center/cover'))
   EOF
   ```
4. One row per decision, up to 5 variants, labelled A1..A5. Variants differ in choreography, easing or mood, never only in colour. One-line caption under each saying what is different.
5. Show it rough. No polish before the first reply.

## How the template works (keep these properties)

- **Every animation is a pure function of time.** A screen is `scr => ({dur, draw(t), hap})`; `draw` sets every style from `t` in ms. No CSS keyframes, no `setTimeout`, no state that accumulates. This is what makes the speed control, Replay, "jump to the end" and mid-animation screenshots free. Particles: closed-form position (drag and gravity), seeded `rng`, so every replay is identical.
- **Frames are W x H in real points, scaled as a block** by `--z`. Write sizes in px as if they were pt. Tailwind is for the page chrome only.
- **Measure with `pos()`** (offsetLeft/Top), never `getBoundingClientRect`: the scale transform does not affect offsets. Measured elements must be laid out: hide screens with `visibility`, not `display:none`, and build after `document.fonts.ready`.
- **Canvas** only for things DOM cannot do (particles, drops, rays): `scr.cv()` gives a 2D context in frame points, cleared every frame. One per screen, 1.5x. Text and layout stay DOM.
- **Haptics** (mobile only) are a list `[ms, kind]` per screen, kinds named after expo-haptics / UIImpactFeedbackGenerator. The template flashes a dot. List them with times in decisions.md. No haptics on the target: leave `hap` out.
- **Flow decisions are live frames**: when the question is "when does the next screen come" or "tap or auto", the variant is a small sequencer that plays screen 1 into screen 2 and reacts to real taps. A still of one screen cannot answer a timing question.

## Show it

If `html_preview` / `html_render` exist (T3 Code: `ToolSearch select:mcp__t3-code__html_preview,mcp__t3-code__html_render`): `html_preview` with the file path (look at the PNG and the console), then `html_render` with `height: 2000` (the frame grows to the content). Otherwise screenshot it with any headless Chrome you have and give the owner the file path to open.

- The screenshot is taken at about t=0, when most things are invisible. To see the middle of an animation, write a scratch copy with a start time and preview that: `sed 's/const START=0/const START=1500/' index.html > <scratch>/t1500.html`. Pick the time of the moment you changed. Sequencers jump on the first frame with START set; that is the check copy, not a bug.
- In an embedded render every frame plays at load and the owner sees only the top. That is why each frame and each row has Replay. Do not add scroll-triggered autoplay; it cannot work there.
- Five phones do not fit 728 px. Default is 3 per row with sideways scroll; the "Frames per row" control is the owner's zoom.
- Keep the page under 512 KB. A background is embedded once in CSS, never per frame.

## Each round

- **Edit with a Python patch, not by hand**: `assert s.count(old)==1; s=s.replace(old,new)` per change. An embedded image is one huge line; asserts catch a patch that silently missed.
- **Picked rows lock**: collapse to one frame, delete the losers' code. Open rows get about 3 new variants near the pick. From the first lock on, the top of the page plays the whole sequence from current picks (label which parts are your defaults).
- **Ambiguous instruction: apply your reading and say which one in the same reply.** "60% faster" (everything or one screen?), "continue button on all" (from the first frame or after the animation?). Do not stop to ask; show it and name the alternative in one line.
- **A number the owner must tune gets a ladder**, e.g. seven frames at 20 / 50 / 80 / 85 / 90 / 95 / 99 %. Faster than three rounds of "a bit more".
- **"Too slow" has two fixes**: play faster, or end sooner at normal speed. They look very different. Speeding up a whole screen was rejected twice; cutting the idle tail was what the owner wanted. Offer the cut first.
- **Say what is example data.** If a bar, count or date is typed in by hand, the caption or your reply says so and asks the real question ("out of what?"). "Mock fill is invented" without that explanation only confused.
- **End every reply with the pick list**: one line per open row, your recommendation in a few words, then the open questions. Write each open question as a full plain sentence with its options. Three-word labels ("Screen change.", "Drop colour.") were not understood.
- **Report what you verified.** You see still screenshots; the owner judges motion. Say "checked by one screenshot at 1.5 s, motion not reviewed" rather than "works".

## decisions.md

- First line: `Mock: index.html (skill mock-loop)` and what it replaces in the product.
- One entry per locked row with everything needed to rebuild it in the target stack (reanimated, CSS, SwiftUI, Compose): times in ms from screen start, easing by name, distances and scales in pt, order of events, haptics with times.
- Write final numbers. After "60% faster", store the divided values, not "x1.6".
- Record rejected directions next to the lock in a few words ("2.2x speed-up rejected: too fast"), so nobody proposes them again.
- Rules the owner states about behaviour go in as rules, not as one variant's parameters ("a resting number is alone").
- Anything that changes what the product must compute (a count that means "practiced" instead of "mastered") goes at the top as an architecture note, and you tell the orchestrator: the mock cannot carry it.
- Keep an "Open" list while rows are open and delete it when empty. When everything is locked, say so and stop.
- Taste the owner states that holds beyond this mock goes into `<mocks>/MOCK-LOOP.md` (product-specific) or the list below (any product).

## Owner taste seen so far (apply by default)

- Loud is welcome, slow is not: big slam, shake, splash, then move on within about 1.5 s. Never make the user wait on confetti.
- Nothing appears by fading in while something else is already visible next to it. Motion starts on the first frame the thing is on screen.
- Rolling numbers: the resting number is alone. Neighbours exist only during the roll and leave with blur and fade.
- No leftovers after an effect (paint stuck on the glass, long trails).
- Rested text that animates must sit on the exact baseline of the static text beside it: same font, size and line height in a clip box one line tall, pinned to the line top.
- Copy inside mocks is real product copy, sentence case, no em dashes.
