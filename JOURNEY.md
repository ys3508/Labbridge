# LabBridge — Working Diary

A running log of how this project got built: the questions raised, what was wrong, and how we fixed it. Read top to bottom as a story, or skim the bold lines.

*Living document — updated as the work continues.*

## How we worked

A simple loop, repeated: **build a slice → test it like a real user → notice what's off → say it plainly → diagnose → fix → verify → commit.** Almost every good decision here started as a blunt observation ("this is awful," "I don't like that label," "why doesn't it warn me earlier?"). The product got sharp because the questions were honest, not because the first build was right.

---

## Phase 1 — Getting on the map

**Q: "How do I connect this to GitHub?"**
Set up git from scratch — SSH key, first commit, pushed to `ys3508/Labbridge`. Wrote a README from the product proposal so the repo explains itself.

## Phase 2 — Reading the specs, then building the input page

Read the design specs (background, where-you're-headed, goals, timeline) and asked the real question: *does the AI have enough to generate a plan?* Flagged the gaps early (where does the skill graph come from? is the first task real or illustrative?). Then built the 4-section input page + review screen in Next.js — with a **stubbed AI** so the interaction could be tested before spending on real calls. (Had to install Node locally first — the machine had none.)

## Phase 3 — Making it actually understand people

**Q: "I entered a finance background and the keywords are completely wrong."**
The stub was a hand-written keyword list, biased toward life sciences — useless for finance/law/anything else. Swapped it for a **real Claude call** (server-side, key protected). Now it extracts from *any* field. Broadened the whole product past its life-science framing.

**Q: "The field box only knows a few things; typing 'data' shows one option."**
Added a comprehensive field pool, then a **type-ahead for the target role too**, plus **initials matching** ("cs" → Computer Science, "swe" → Software Engineer, "pm" → Product Manager).

## Phase 4 — From an input form to a real plan

**Q: "If I deploy this, can it actually generate onboarding materials?"**
Honest answer: no — it only captured input. Two paths offered; picked **Option A (a quick AI-generated plan)** to see materials end-to-end, then **Option B (a grounded engine)** built in slices:
- **Grounding** — every resource verified real against Open Library / OpenAlex, or an honest gap.
- **Checkers** — an automated pass that flags over-teaching and unreachable first tasks.
- **Web grounding** — courses/docs resolved to real official links.
- **Hard grounding** — "verify-and-drop": never show an unverified resource; retry once for a real alternative.

## Phase 5 — Reading job links honestly

**Q: "I pasted a LinkedIn link, it failed to read it, but it only told me on the final page."**
Two bugs. (1) Links weren't actually read — fixed with a server-side fetch that reads real postings and **honestly fails to a paste box** when a site blocks it (LinkedIn always will). (2) The failure surfaced too late — moved the warning to the **review step, before generating**, and made the button say "Build from background only." Also stopped the header ever showing a raw URL.

## Phase 6 — Sharpening how we ask the model

**Q: "Show me the exact prompt you send — don't clean it up."**
Pasted it verbatim and reviewed it against a sharp checklist (who is this written for? what's the job to be done? does it invent things?). The biggest miss: it never told the model it's writing for a **career-changer who can't yet judge a good path**. Added that, plus per-gap "bridges from your world," and made depth/purpose reshape the plan. Then flipped resources to **retrieval-first**: retrieve and verify a real candidate pool, and the model only *selects and explains* — it can't invent.

**Practical asides that shaped the build:**
- **"Which version am I testing — local or Vercel?"** → Clarified: test on `localhost`; the money is the API calls, not the hosting; keep a public URL private + set a spend cap.
- **"When I paste a resume I have to click out before anything happens."** → Made analysis fire instantly on paste; surfaced **Field and Sector** as their own categories.
- **"I don't like 'Add material' — people will skip it. And 'No resume handy?' makes people skip the manual fields."** → Reframed labels so they invite input instead of causing skips ("Show us what you're aiming at"; "Add more by hand — even if you pasted a resume"). Made the target box accept a broad field *or* a specific role.

## Phase 7 — The big pivot: reading list → interactive course

**Q: "I tested it and the onboarding plan is awful. It's a reading list. My instinct was a personalized, interactive training course."**
This was the turning point. The real product isn't a better set of links — it's **continuity**: tasks, checkpoints, progress. Rebuilt the generator so:
- **Every module ends in a concrete, time-boxed task** that produces a deliverable (a script, a memo, a model), not "read about X."
- **Resources are scoped to that task** — the exact chapter/section needed, or nothing if it's hands-on.
- **The UI is a course** — module cards with the task, a "Done when" check, per-module checkboxes, and a **progress bar that saves on your device**.

**Q: "Tune the task quality further."**
Raised the bar from homework to real work: the tasks now form **one coherent project** (load → clean → analyze → dashboard, each building on the last), mirror the **actual artifacts of the target role**, and each carries a **checkable "done when."**

## Phase 8 — Making the course feel like a job, not a class

**Q: "Here's a review of a real generated plan (MPH epidemiologist → pharma RWE analyst) — fix it."**
A detailed, prioritized critique. Worked through it:
- **The header lied.** It said "Toward Data Scientist" while the whole body was about RWE. Two fixes: the header now prefers a *read job posting's* role over a free-text box that disagrees with it, and the generator is now forbidden to re-categorize the stated role in prose (an "RWE Analyst" never becomes a "Data Scientist"). Same gate applied to dates — no inventing "August 2026" unless the user gave a deadline.
- **Strengths should subtract, not praise.** "You already know X" became "you already know X, *so skip Y*" — the value of onboarding is eliminating redundant learning.
- **Modules became assignments, not lessons.** Each task now starts from a stakeholder request ("your medical team asks…"), *hands* you named inputs ("you're given claims_extract.csv") instead of telling you to go find data, and names **who consumes the output** (Medical/Regulatory/Business).
- **The capstone became a 30-60-90.** The old "first contribution" was a graduation project mislabeled as week-one work — and it referenced module outputs that didn't exist yet. Now it's a staged **90-day readiness project** (reproduce → modify → own), which comes *after* the modules, so the logic is coherent.
- **Resources justify themselves.** Each pick now states the gap it closes, the exact part to read, and what to skip — a decision, not a bibliography.

## Phase 9 — The reframe: from "AI learning-path" to "enterprise onboarding"

**Q: "Here's a spec to reposition the whole thing as career-transition + enterprise onboarding, and re-architect the layout to lead with value."**
The organizing frame the Phase-8 fixes were reaching toward. Two coupled changes:
- **A new prompt spine.** The generator now designs "how a new hire becomes productive," on an explicit 7-step backbone: transferable skills (→ what to *skip*) → job-critical gaps only → map each gap to a real responsibility → manager-assigned tasks with given inputs → deliverable + success criteria → a staged **observe → assist → own** arc → an independent contribution at the end.
- **The horizon is now DERIVED, not hard-coded.** The old "30-60-90" was a lie when someone had a 3-week runway. Now: a deadline *is* the horizon (phases compress to fit), a weekly pace derives one, and only an open-ended plan falls back to a goal-based default — shown as a correctable assumption, never silently asserted.
- **Layout inverted to lead with value.** The page used to open with two long assessment lists and bury the course. Now: a value-first **hook** → the **course, featured** as the center of gravity → the **independent-contribution** capstone → and the assessment + self-check **collapsed** below as verification drawers ("expand to see the reasoning"). The self-check is now failures-only and quiet by default, not a wall of "cannot confirm" hedges.

The principle: *lead with value, defer verification.* The course earns the spotlight because Phase 8 made each module a real assignment worth featuring.

**Snag: "Plan generation failed."** The richer schema (hook + per-task stakeholders + staged arc) overflowed the 4096-token output cap, cutting the JSON off mid-string so it wouldn't parse. Raised the cap to 8192 and added a clear "plan too long" guard if it ever hits the ceiling again.

## Phase 10 — Shift 1: modules become containers, not pointers

**Q: "Turn each module from a pointer into a container — it should teach the concept before it asks me to work."**
The plan's weak spot: a module was `topic → task → link`, so the actual learning happened off-page (or not at all). Rebuilt each module into a self-contained learning object:
- **Teach first.** Every module now carries a **concept** (120–220 words in the learner's terms, with key-term glosses and a "common trap"), a **worked example** built on a *tiny named object* (one patient, three rows), then the assignment. You shouldn't need to leave the page to understand the idea.
- **The assignment got realer.** Explicit **manager request** ("Your RWE lead says…") and **given inputs** (a named file/ticket you're handed), plus a practical **self-check** (checkable criteria + red flags) — "another analyst can reproduce your counts," not "you feel confident."
- **Resources demoted to backup.** "For this task" → "Supporting reference — use only if you want backup." The container is the product; the link is a safety net.
- **Facts vs fluency guard.** Now that we generate teaching prose, a rule keeps it from inventing precise clinical/coding/regulatory specifics — teach the general shape, never fabricate a threshold as fact.
- **Deadline fidelity.** A test showed the model transforming `2026-08-07` into `2026-08-27` in a phase label. Fixed at the root: the **UI owns the factual deadline** (renders it verbatim), and the model only supplies *relative* phase windows ("Weeks 1–2") — it can no longer touch the date.
- **Bumped output budget to 16k tokens** (the container plan is far larger) and reset expectations to ~1–2 min.

Still ahead in this shift (not yet built): a static module-quality checker (banned phrases, min lengths) and golden regression fixtures.

## Phase 11 — A second agent joins

**Q: "I want to let Codex work with you together."**
Set up the repo for two AI agents working in parallel without colliding:
- **`AGENTS.md`** — Codex's instruction file (the way Claude reads context), capturing the stack, the Claude-API conventions that bite (models, `output_config` structured output, no `effort` on Haiku, `max_tokens` sizing), the retrieval-first pipeline, the non-negotiable product rules (grounding, facts-vs-fluency, fidelity), and the "keep JOURNEY updated" habit.
- **`TASKS.md`** — a lane split so we don't edit the same files: Claude keeps the high-churn prompt/render/checkers; Codex starts on mostly-new files (the static module-quality checker, golden fixtures, grounding hardening).
- **Branch discipline** — each agent on its own branch, `main` integration-only, rebase before push, worktrees for true parallelism.
- **Codex reviewed the setup and agreed**, adding two rules we made explicit: check file ownership before editing (propose, don't sneak "small helpful changes"), and no agent merges its own branch — Claude reviews Codex's work for product-rule alignment first, with Sissi as final decision-maker.

## Phase 12 — Making the richer modules easier to read

**Q: "Shift 1 is working, but the page feels dense — can one module feel lighter without losing substance?"**
Codex temporarily crossed into the PlanView lane at Sissi's request and polished the module presentation:
- **Labels got warmer.** "Concept" became **"Core idea"** and "Worked example" became **"See it in practice"** so the section rhythm feels less academic.
- **Module hierarchy got clearer.** Each content type now sits in a lighter, reusable panel; the capability title is stronger, the background bridge is a quiet callout, and assignment/self-check sections breathe more.
- **References stopped competing with the lesson.** Supporting resources are collapsed by default and described as optional backup, keeping the embedded teaching container as the main product.

The principle: after Shift 1 made the content smarter, the UI needed breathing room — not a new architecture, just clearer hierarchy and less visual competition.

**Follow-up: "It still feels like studying, not doing the job."**
The page shifted from an all-at-once course list toward a **project workspace**:
- The long hook became a compact mission brief: already-strong skills, what still needs learning, and the concrete mission.
- The course list became **one active task at a time**, with task navigation and previous/next controls, so the learner moves through sessions instead of staring at the whole plan.
- Each task now exposes a visible **deliverable artifact** and a lightweight workspace strip (notes, draft, checklist, deliverable), reinforcing that the output accumulates into a project folder.
- Supporting references were renamed to **"Need another explanation?"** so they feel like backup help, not the center of the experience.
- A tiny "Before you start" check gives the learner an immediate win before the lesson begins.

The principle sharpened: LabBridge should help users complete work artifacts, not merely consume a personalized course.

**Second follow-up: "The workspace is better, but it still teaches before making me try."**
The task screen now leads with doing:
- **Assignment first.** The learner sees the job request, deliverable, draft box, steps, and checklist before the explanation.
- **Help is revealed when needed.** Core idea, worked example, and outside references moved behind a "Stuck?" drawer so the default experience is try → get help, not read → maybe act.
- **The sidebar became persistent.** Project files and the AI mentor sit beside the active task on desktop, so it feels like one project workspace rather than disconnected pages.
- **Deliverables feel more real.** Each task has an "Open" affordance, draft notes, and a completion reward that says the artifact was added to the project.

The product direction is now clearer: AI should behave like an onboarding manager watching the work, not a one-time course generator.

**Third follow-up: "Make this a generic learning engine, not an RWE-specific course."**
The branch now encodes the product architecture explicitly:
- **Workspace layer first.** The plan view widens into a project workspace with a persistent sidebar, project files, deliverables, draft notes, task progress, and an AI mentor entry point.
- **Horizontal overflow fixed at the source.** The wider workspace briefly exposed a browser-specific failure mode: long generated artifact filenames could overflow their cards, and an older `100vw` wrapper could leave Chromium preserving a stale horizontal scroll offset. The root wrapper now uses normal centered max-width layout, long filenames break instead of widening panels, the page clips accidental x-overflow, and the workspace resets stale `scrollLeft` to zero on mount.
- **Learning layer second.** Explanations are no longer the default body of the page; they live behind a task-linked learning layer with pages for mental model, example, mentor, and extra help.
- **Project-first generation.** The plan prompt now tells Claude to generate project tasks first, then only the concepts required for the current deliverable. Concepts are capped to Slack-message length (80–150 words) instead of mini essays.
- **Generic engine framing.** The prompt describes the pipeline as role/project/company/background → tasks → skills → gaps → learning layer → deliverables, so it should work across domains rather than hard-coding RWE-like chapters.

**Fourth follow-up: "Make the learning layer progressive, not a long document."**
The active task now behaves like a sequence of **Moments** rather than a scrollable lesson:
- **One objective per screen.** A task moves through Mission → Question → Mental model → Visual → Example → Practice → AI coaching → Apply to project. Each Moment shows only what the learner needs at that point.
- **The learner tries earlier.** The first decision appears before the explanation, then the concept, visual, and example unlock progressively.
- **Project workspace stays persistent.** The sidebar still holds the project files and mentor entry point, while the main panel behaves like a guided onboarding flow instead of an article.
- **Completion becomes artifact-driven.** The final Moment asks the user to add draft notes/deliverable work to the project, then marks the task complete.

The principle: the user is not completing a course. They are completing the artifacts expected from a real first assignment, with adaptive learning and AI mentorship wrapped around the work.

---

## Phase 13 — Moments: a manager beside you, not a lesson

**Q (Sissi, brainstormed with Codex): "Moments should feel less like pages of a lesson and more like a manager walking beside you while you produce one work artifact."**
We turned that into a **Moment grammar** — a fixed rhythm with variable length: `Brief → Question → Model → Visual → Practice → Coach → Artifact → Reward`. Rules we agreed on (all three of us):
- **Code assembles the flow, the model never chooses it.** Always-on beats (Brief, Coach, Artifact, Reward) plus conditional ones (Question/Model/Visual/Practice) that appear only when a task has that content — 4–8 moments per task, deterministically.
- **Coach is honest by construction.** No fake AI: it's a self-check the user *ticks* against the criteria, with a "Watch for" list and a plain note that real AI review is coming later. The future `/api/coach` slots in above it without pretending now.
- **Reward reads live state** — the ticked count and the saved draft feed the payoff ("Self-check: 2/3 confirmed · memo added · Next: …"), so progress is earned, not a canned banner.
- Along the way: restored the personalized **hook** (generated but not shown), un-truncated the taught concept, added a per-task **comprehension question**, and cut the fake-AI mentor panel.

Built and verified entirely **offline in mock mode** (`?mock=1`) — zero API — while the balance was unpaid. We also stood up that mock mode (a fetch interceptor + canned data) so the whole app runs without spending, and settled a standing working rhythm: **Claude/CC writes specs, acceptance criteria, and reviews product fit; Codex executes code changes, verification, cleanup, and implementation tasks.** Codex should keep future implementation notes in `JOURNEY.md` so later agents can see what changed, why it changed, and how it was verified.

**Codex cleanup pass from CC's handoff.**
CC handed off `revise/handoff-to-codex.md`; Codex executed item A only: removed obsolete `PlanView` helpers left behind by earlier learning-layer iterations (`QuickWin`, `LearningLayer`, `CoachChecklist`, `WorkPath`, `FlowBox`, `FlowArrow`, `ModulePanel`, `SubLabel`). This was pure dead-code removal — no Moment behavior changed. Verified by grep (no definitions/references remain) and an offline browser smoke test at `?mock=1`: Brief → Question → Model → Visual → Practice → Coach → Artifact → Reward all rendered with no console errors.

**Task navigation became earned state.**
Codex implemented CC's `revise/task-navigation-spec.md`: removed the competing TaskPager, made Reward the forward-navigation engine, persisted per-task Moment position / Coach ticks / draft notes under plan-scoped localStorage keys, and upgraded the sidebar into a real project map with complete, in-progress, future, and capstone states. Future tasks and the readiness project are dimmed-but-openable with inline "start anyway" nudges, not locks. Mock mode now reopens directly into the workspace after refresh so offline resume behavior can be verified without API calls. Verified in `?mock=1` against the spec's 9 acceptance criteria: Task 1 Reward advanced to Task 2 and marked progress, Task 2 resumed at Coach after switching and refresh, draft text persisted, Task 3 showed the future-task confirm and honored Start anyway, the capstone queue item scrolled to the independent contribution card, and no console errors appeared.

**Page hierarchy became weight-based instead of document-like.**
Codex implemented CC's `revise/page-hierarchy-spec.md`: the top brief is now only the hook, a "Your mission" north-star sentence, compact strengths/gaps chips, and the existing quiet goal chips. The old two-column strengths/gaps and duplicated mission box left the opening, while the full strengths/gaps detail remains available inside the collapsed reasoning drawer. The workspace card now has the strongest visual treatment so it reads as the main product surface, and the timeline/pace note moved into "Your independent contribution" instead of floating as a standalone paragraph. Added optional `northStar` to the plan schema and mock mode, with a UI fallback to the first task when old plans do not include it.

**The plan view became a single-surface workspace.**
After Sissi rejected the remaining five stacked sections, Codex implemented `revise/single-surface-workspace-spec.md`: the briefing is now a first-arrival doorway keyed by `lb_briefed_<planKey>`, and the workspace becomes home after entry/refresh. The workspace no longer renders contribution, reasoning, self-check, or payload utilities as stacked sections below it. The readiness project now opens from the queue into the main stage, while "Why this plan?" opens a right-side drawer containing the full strengths/gaps reasoning plus the plan self-check result. Back-to-edit and payload inspection moved into the drawer footer, and blocked job-link honesty remains visible as full briefing copy plus a compact dismissible workspace banner. Verified by production build and mock-mode browser smoke test.

**The project folder became earned artifact state.**
Codex implemented `revise/sidebar-workspace-spec.md` inside the single-surface shell: sidebar files now show honest artifact states (`○ outlined`, `● draft`, `✓ final`) derived from persisted drafts and completion state. Clicking a non-future file opens an inline draft preview with `Continue →` / `Reopen →`; future tasks still show the existing start-anyway confirmation. The folder now exports a zero-API Markdown project via a real `download` link once any draft exists, with empty artifacts written honestly as `_Not written yet._`, and the footer ties files to the readiness project. Verified in `?mock=1` by fresh-origin browser checks, draft persistence, preview behavior, Reward completion, future gating, export href contents, no console errors, and no horizontal overflow. Per the preview-harness rule, Codex did not run `npm run build` while the dev server was active.

**Progress now measures files built and gaps closed.**
Codex implemented `revise/progress-states-spec.md`: the workspace header no longer shows a percent and now says `{N} of {M} project files built`, with one segment per task. Segments can tint for saved moment/draft activity, but the counted number only changes through Reward completion. To enforce that honesty rule, the old task-header manual done toggle was removed; completion now flows through `markDone` from Reward only. The mock/schema gained optional `closesGapIndex`, and the Briefing gap chips flip from `□` to `✓` only when every mapped task for that gap is in `done`; old plans without mappings remain static. When all tasks are complete, the header hands off to readiness: `All {N} files built — your readiness project is open ★`. Verified in mock mode without running `npm run build`: all-done restore, closed-gap Briefing, no manual mark-done button, no percent in the workspace header, mobile no-overflow, and no console errors.

**Completion rewards now say the earned state out loud.**
Codex implemented `revise/completion-rewards-spec.md` items A–E only; item F remains parked with no socket, stub, or fake manager reaction. Reward now computes `doneAsIf = done ∪ currentTask` so it can show the exact moment a mapped knowledge gap closes, then the final task adds a before/after mirror built from `knowledgeGaps` and real deliverable filenames. Readiness now prepends a handoff memo only after all tasks are done, with real draft/file/gap counts and a shared zero-API Markdown download link. The project-folder export label now carries live draft/word counts, and workspace reloads can show a quiet welcome-back line derived from persisted moments/drafts/done state. Verified in mock mode without running `npm run build`: final mirror, handoff memo/download, heavy export label, no F/coach output, mobile no-overflow, and no console errors; fresh/early/fallback reward guards were verified by code path because the browser runtime does not expose localStorage reset.

**Artifacts became individually portable.**
Codex implemented `revise/artifact-experience-spec.md`: draft edits now write a plan-scoped `lb_draftmeta_<planKey>` timestamp, file cards append an honest "edited {date}" label only after a real edit, and file previews show the fuller last-edited date/time. Non-empty previews now expose a real zero-API Markdown download for that single artifact (`# filename` plus the user's draft); empty files still show the existing empty state and no per-file link. The whole-project export path was left untouched. Verified in `?mock=1`: data-URL per-file download decoded to the file header plus draft verbatim, empty files showed no link, edited labels survived refresh, a second edit updated the visible timestamp, and no console errors appeared.

**Claude stepped into the implementation seat (Codex hit its rate limit).**
With Codex rate-limited, Claude implemented §1–3 + §5 of `revise/remaining-before-visual-spec.md` (Codex had gotten one uncommitted edit in — the banner copy — which is included):
- **Demo mode is now a product feature** — "Or explore a sample plan →" on the input page; the banner reads "Sample plan — explore freely · exit sample" instead of dev-speak. Zero API end-to-end.
- **Sample coaching (demo-gated)** — the Coach beat gains a labeled "not AI" canned-coaching panel, replies templated over real state (draft length, first unticked criterion, key terms). Renders nothing in the real flow; it's the `/api/coach` UX socket.
- **A11y semantics** — ←/→ walk the moments (skipping inputs/dialogs), Escape closes drawer and file preview with focus returned to the trigger, focus trap in the drawer, `aria-current`/`aria-expanded`/`role="progressbar"` where they belong. (One catch during verification: focus-return via rAF lost the race with React's re-render — fixed with a small timeout.)
- **Honest Retry** — plan-generation failure now offers a Retry button (user-initiated, never automatic — each retry is a paid call).
Roles reverse for review: Codex reviews this when its limit resets.

**Housekeeping before the paint: lint, honest docs, and a second persona.**
Three closers before the layout/visual passes: (1) **ESLint** configured (`next/core-web-vitals`; the one purely stylistic rule off) — the codebase was already clean. (2) **The docs stopped lying** — README rewritten from the Phase-1 proposal era to the actual product (workspace, moments, demo mode, principles), AGENTS.md's architecture refreshed, TASKS.md board rebuilt, this diary's tail updated. (3) **A second demo persona** — consultant → growth equity, switchable from the demo banner — whose third task is deliberately *thin*: it proved the variable-inclusion path live for the first time (6 moments instead of 8, no resources, honest hands-on state). Codex review waived by Sissi (out of credits); merged on her authority.

**The layout foundation: discipline before paint.**
Claude implemented `revise/layout-foundation-spec.md` — the zero-behavior pass that readies the skeleton for visual design: 6 named type roles replace every ad-hoc bracket size (reading content now speaks at 16px with a ~65ch measure; chrome stays small), spacing snapped to three tiers, counters in tabular-nums, `prefers-reduced-motion` respected. The big one: a desktop **app shell** — the page body no longer scrolls at all (scrollHeight == viewport, measured); the sidebar and moment stage scroll independently while the header stays put. Mobile keeps normal page scroll. Two real bugs fixed en route: the moment dots were ~6px tall (untappable — now 40px hit areas with the small visual dot inside), and a sneaky one — `.fade-up`'s retained `translateY(0)` transform made the workspace the containing block for `position:fixed`, silently clipping the drawer 16px off the viewport edges; releasing the transform after the animation (`backwards` fill) makes the mobile drawer a true full-screen sheet. Verified by measurement in `?mock=1`, zero API; behavior smoke intact.

**The visual pass: calm analyst workspace, and the palette now enforces honesty.**
Claude implemented `revise/visual-design-spec.md` — the final pass. The ground is a flat warm off-white (the decorative radial gradient and the workspace emphasis gradient are gone — surfaces earn dominance by being the most solid white on the page). The ink ramp was darkened so every text tier clears WCAG AA (ink-faint was 2.9:1 — now 4.6:1, measured). The **briefing hook renders in a system serif** — day one reads like a letter from your manager, then the workspace snaps to clean UI type; zero font downloads. The Moment vocabulary went to work language: **Brief · Check · Model · Example · Try · Coach · Draft · Wrap** (display strings only; saved progress is index-based and survives untouched). The draft area became a small **document** (mono filename strip, real Saved · N words meta) — and the restyle flushed out two unearned-state relics: a dead "Open →" button and a hardcoded checklist whose first item was always ✓. The Wrap beat is now a **work receipt** (line items, no banner energy), a keyboard **focus ring** landed globally, and the unused DoneReward component went with the rest. Verified in `?mock=1` by computed style: serif on the hook, exact ground color, zero gradient classes, contrast ratios, receipt + editor rendering, behaviors intact, no console errors.

**Q (Sissi): "You sure you finished visual design? It's all the same."**
She was right at the impression level — the first token values were too timid (#faf9f7 ground vs the old #fbfcfd is a difference of nothing). Amplified: the ground went to a genuinely warm paper (#f4f1ea, all text tiers re-measured AA on it), and the briefing letter got display size. Now the white workspace visibly floats on warm paper and the page reads as designed, not just re-tokened. Lesson recorded: a visual pass must pass the squint test, not just the acceptance criteria.

**Deploy-ready morning: CI, a no-key story, and a green production build.**
Zero-API closers for shipping a public demo: a GitHub Action now runs lint + the checker/fixture smoke (`npm run check`) + a production build on every push — a safety net for both agents. When plan generation fails (e.g. a deploy with no API key on purpose), the error now offers "explore a sample plan →" so a public visitor lands somewhere real instead of a dead end. `npm run build` verified clean (87 kB first load). The play: deploy to Vercel with NO `ANTHROPIC_API_KEY` set — the demo works fully for anyone, real generation degrades honestly, and the spend risk is exactly zero.

**Q (Sissi, annotated screenshot): "The briefing wording loses people. I want a roadmap — show users they can do whatever they want as long as they follow it. And 'tell us what you already know' has nowhere to tell us anything."**
Three catches in one review — including a genuine honesty bug (copy inviting an action the UI didn't offer) that both agents had missed. The briefing was rebuilt around her confidence framing — *confidence is a conclusion the user draws when the road looks short, walkable, and already begun*:
- **The road starts behind you**: a green "You today" node listing real transferable strengths — you're partway down the road before reading a word.
- **The whole road, priced**: "3 stops · ~9–12 hrs of hands-on work · your ~4-week runway" — all real numbers (timeboxes summed honestly; if any timebox can't parse, the hour math is omitted rather than faked).
- **Stops are capabilities with receipts**: each shows its price chip, its bridge line ("same instinct as…"), and the mono filename you'll walk away holding. The ★ destination is the role itself.
- **"I already know this" trims the road live** — totals shrink on click, trims persist, and the note stays honest: the leaner plan regenerates only when the live model is funded; nothing is silently dropped from the workspace meanwhile.
- **The CTA got priced**: "Enter your workspace →" became "Start your first stop — 3–4 hours →". You don't ask for a journey; you ask for one small, priced step.
The serif letter demoted to a small supporting line (her font critique), and the dead invitation now points at the real toggles. MissionBrief/BriefChip retired. Verified live in the demo, zero API.

**Q (Sissi, second annotated pass): "Too many words still. The filenames — no one can read 01_a_one_page. And write down everything we talked about but never did."**
Plus she caught a shipped bug: literal `\u201c` rendering in the beginner note (an escaping slip). All fixed: filenames now slug the task TITLE's meaningful words (`01_data_orientation_memo.pdf`, not `01_a_one_page_memo_tables_present_grain_of_ea.csv`), extensions key off the title only, the hook shows one sentence, per-stop bridge lines left the roadmap (it's a map, not prose), and TASKS.md gained **the honest ledger** — every discussed-but-never-built item with dates, split by what blocks it. She also brought the first real validation source (IQVIA's RWE getting-started primer); the coverage triangulation lives in `revise/validation-notes.md` — two real findings (lifecycle context thin, common-data-model absent), both queued for live-model validation.
**Third pass: "why do you need to show filenames here???"** — right again. The file chips on the roadmap (Claude's "receipt" idea) read as technical noise to someone who hasn't met the workspace folder yet. Removed; each stop is now one scannable line (capability · price · trim toggle), and the file metaphor stays where it's taught — inside the workspace.

**Q (Sissi): "For explorers ('career move' / 'just curious'), get LinkedIn authorization and automatically find people they might know in the target field."**
The instinct was right — explorers need humans more than curricula — but the implementation was impossible: LinkedIn's API doesn't expose network data to products like ours, and the scraping route is litigated ToS territory that would poison the trust brand. Built the honesty-feasible version instead (`revise/talk-to-humans-spec.md`): a purpose-gated **"Talk to humans" stop** where the model writes the words (personalized archetypes, outreach drafts in the user's own voice, search query strings) and the **code builds the URLs** (legit LinkedIn people-search links — the user searches inside their own account; nothing is ever sent for them). The stop doubles as plan validation: an explorer's two informational interviews test the field AND our plan against a real practitioner. Mocked live in the growth-equity persona (now a truer story: a consultant *exploring* the move), stop 2 of 4, with the honest footnote under the search buttons.

**Q (Sissi): "I don't want you hand-writing the plan — there's no meaning in validating that. Here's the same persona through raw Claude and ChatGPT. What do we learn?" (and: "RWE is just an example, right? Changes must be universal.")**
The competitive read was humbling and useful: the Claude one-shot out-taught our sample (practitioner traps, ask-your-manager questions, a compliance rule, self-falsification steps, real calendar weeks), while ChatGPT's curriculum independently confirmed the IQVIA lifecycle-orientation gap. Both lack everything around the words: verification, state, artifacts, control, guarantees. Absorbed the lessons into the contract as FIELD-AGNOSTIC patterns (her explicit check): **askYourTeam** (fidelity turned into action — the questions no plan can know, adapted per field), **traps[]** (2-4 practitioner mistakes per module), **flagged conventions** (teach the common threshold, marked confirm-locally, instead of omitting), a **self-falsification step** in later modules, the **canonical-artifact review** pattern (read one verified public artifact — connects the resource layer to a task), a hardened **orientation requirement**, functional cap 4-6 (trims as the pressure valve), and **UI-computed calendar spans** from the user's real deadline (the model stays relative; the app prints the dates). Both demo personas carry the new fields — the growth-equity ones wrote just as naturally as the RWE ones, which was the universality test passing. Comparisons recorded as #2 and #3 in `revise/validation-notes.md`.

**Q (Sissi, task-1 screenshots): "How can a user know it without you feeding them useful information? Zero background, zero explanation — basically I don't like the plans."**
She was right, and the receipts made it worse: her ORIGINAL moments vision had teaching at position 2 and the quiz at position 4 — the build drifted to quiz-at-2 chasing the "generation effect," which for a real career-changer reads as a test about words nobody defined. Three fixes: (1) a new **`context`** field — 60-120 words of plain-language scene-setting a total newcomer needs, rendered FIRST in the Brief before the manager's ask (the speech a real manager gives before handing anyone a task); (2) **the order restored to hers**: Brief → Model → Example → Check → Try → Coach → Draft → Wrap — the question now tests whether the idea landed, after it was taught; (3) **teaching budget raised** (concept 80-150 → 150-250 words) — the live model will fill it; the mock stays lighter than the contract demands. All seven demo modules across both personas got hand-written contexts as the pattern proof. Lesson logged: when the builder's pedagogy theory and the designer's original instinct disagree, test with first-time eyes before shipping the theory.

**Q (Sissi): "The workspace should feel private — 沉浸式学习, no distraction. Too many progress bars. And embed a learning toolbox (notes / screenshot / chatbot / 模拟软件)."**
Two features, one philosophy — subtract the chrome, add quiet help:
- **Focus mode, automatic.** Entering a task's moments collapses everything non-essential: the sidebar disappears, the header becomes one line (☰ Workspace · task title · 1/3), the four redundant progress indicators reduce to a hairline + tiny count, the dots hide, and the stage centers at reading width. Wrap or ☰ restores the full workspace — the folder is for *between* tasks. (She counted four progress indicators on one screen; she was right.)
- **The Toolbox** — a slim rail that survives focus mode, opening overlays so help never navigates away: **Notes** (per-task thinking space, separate from the Draft, persisted, exported with the project under `### Notes`), **Glossary** (every keyTerm in the plan, searchable — instant "what did that word mean?" with zero AI), **Snapshot** (her "screenshot," honest mechanics: captures the current moment's content into Notes with a 📌 reference — no browser permission circus), and **Coach** (the demo's sample coaching moved here from the Coach beat; in real mode the icon doesn't render until `/api/coach` exists — no dead buttons). 模拟软件 (the interactive worked-example table) parked on the ledger pending structured rows from the live model.
All verified live: auto-focus on entry, notes persist and ride the export, glossary search hits, snapshot appends, ☰ restores.
**Follow-up: "why so much empty space around the workspace?"** — Claude had capped the focused *container* at reading width instead of just the paragraphs (which already carry their own measure), leaving a white card floating inside a white card. Fixed: in focus the outer shell dissolves entirely — borderless slim header on the ground, zero padding ring, the moment card as the single surface at a wider column. The work owns the screen now. One process note: two of the day's python patch scripts died mid-run and silently discarded their in-memory edits — caught both times by post-write boolean checks, which are now the habit.

**Q (Sissi): "Can I insert YouTube tutorial videos — legally, without paying?"**
Yes — through the one sanctioned door: YouTube's official embeddable player (their ToS explicitly permits it; creators who object can disable it per-video). The don'ts stay dont's: no re-hosting, no ad-stripping, no transcribing videos into "our" teaching. Product-wise, videos became just another **verified resource kind**: YouTube's keyless oEmbed endpoint confirms a video exists and returns its true title/channel — verify-and-drop for video, at zero cost. Her first find ("What is Real-World Evidence?", AbbVie) was oEmbed-verified live and now plays **inside the moment** via the privacy-mode (nocookie) player — watch without leaving, exactly the 沉浸式 direction. Fixing the resource layer also settled an older debt she'd exposed: the demo's two placeholder resources (invented catalog IDs wearing real ✓ badges) were replaced with live-verified OpenAlex papers (Funk 2014 on claims misclassification; the RECORD reporting statement). No resource in the demo is fake anymore. Live-pipeline video search goes on the API-day ledger.

**Q (Sissi): "When we put papers, can we cite the most important information so users get it right away?"**
Yes — with one honest rule: **cite from fetched text, never from memory** (a model "summarizing" a paper it hasn't read is hallucination with a citation attached). Resources gained a `keyPoint`: 1-2 sentences quoted VERBATIM from the paper's abstract (OpenAlex serves abstracts free), attributed "— from the abstract," under the use note. The live fetch demonstrated the rule immediately: the RECORD statement has an abstract → it got a real quoted key point; Funk 2014 has no abstract in OpenAlex → it honestly got none. At API day the select stage fetches abstracts and Haiku picks the task-relevant sentences verbatim (ledger). Verify-and-drop now extends to citations.

**Q (Sissi): "What actually costs API? If I scroll around a generated plan, does that bill?" — then she topped up.**
Mapped every action to its cost (scrolling/working in a plan = free forever; building = ~$0.35-0.50; each settled resume edit = a small Haiku call) — and the audit found a real spend trap: **the plan lived only in memory, so every page refresh re-billed a full Opus generation.** Shipped the armor before her first paid run: a **generation cache** — plan + resources + self-check stored in localStorage keyed by an input hash. Same inputs → the paid plan loads instantly, free; changed inputs or Retry → fresh generation, cache overwritten; demo mode bypasses (personas share an empty form and would collide). Also flipped `WEB_AUGMENT` off for validation economy. Pay once per plan; own it.
**Follow-up: "can you make it save this time's plan?"** — the cache was already live, but her phrasing exposed the missing half: the cache keeps a plan *in the browser*; it doesn't give you a *file*. Added **"Download this plan (.md)"** to the Why-this-plan drawer — the full generated plan (mission, strengths/gaps, every task's context/concept/traps/example/check/assignment/ask-your-team/self-check, the readiness arc) as portable markdown. A paid plan is now savable, shareable, and reviewable outside the app — exactly what validation day needs.

**Validation run #1 attempt: "Plan generation failed."**
Her first paid run hit a real API wall we'd built ourselves into: `400 — the compiled grammar is too large`. Every field added this week made the structured-output schema so detailed that Anthropic's grammar compiler refused it (and probes confirmed the constraints: every object must be strict + fully enumerated, so you can't just loosen the leaves). The escape: **generation now uses a FLAT schema** (strings and string-arrays are grammar-cheap) and the route adapts it back to the rich nested shape the whole app consumes — `"term — meaning"`, `"label | query"`, `"Stage | timing | goal"` string formats, split server-side. Penny-sized Haiku probes verified the fix before asking her to spend again; her failed 400s billed nothing. Bonus intel from the same run: **live resume extraction worked well** — her annotation asked to check keyword accuracy, and the extracted field/sector/skills matched the fixture resume cleanly.

**VALIDATION RUN #1 — the real model, under the full contract: PASS.**
Third attempt (after the grammar fix) generated the plan this whole week aimed at. Concepts ~200 words that actually teach, senior-grade traps, ask-your-team questions better than the spec imagined, flagged conventions everywhere a one-shot would have asserted facts, the horizon compressed to her real 4-week deadline instead of a canned 30-60-90, a coherent five-task project ending at her actual ticket — and every honesty gate intact. The "is the content too little / will it get better with API" question that she asked three times is now answered with evidence: **live output roughly doubled the mock's teaching density on the first run, zero tuning.** Open nits logged (duplicate capstone label, lifecycle/OMOP still thin) in `revise/validation-notes.md` #4.

**Q (Sissi): "Now I'll review the paid plan page by page — don't change anything until I finish. No action; brainstorm with me and make notes." (in progress)**
The most disciplined stretch of the project: a two-reviewer read (Sissi structural, Codex technical) of the live plan, one beat at a time, with every finding numbered into a ledger instead of fixed on the spot. Task 1 fully reviewed (8 beats), Task 2 through the Example beat — **55 items** in `revise/plan-review-notes.md`. The headline findings: the *content* largely passed (bridges and ask-your-team blocks are reliably senior-grade) but the *loop* failed the same way three times — the app asks the user to attest to work it gave them no way to do (tick profiling of tables that don't exist; self-check a draft one page before the draft box; celebrate "You closed a gap ✓" while the same screen prints "Draft still empty"). Root cause: no data and no review step. The wrap bug turned out to be a variable literally named `doneAsIf` — completion fabricated by navigation, our own earned-state rule violated ten lines from a comment bragging about removing unearned-state relics. Also confirmed: the page-2 and page-3 templates have slot-level defects that reproduce identically across modules, and the generator commits about one confident simplification per module that a senior person would have to un-teach (lab claims ≠ lab values; first fill ≠ initiation without a washout) — which begat the idea of an "un-teach scan" dimension for the existing plan checker. Her must-do pair before any real user: ship the synthetic CSVs, and gate the checkmark on the draft being non-empty. Consolidation into a prioritized spec fires the moment she calls the review complete.

**Q (Sissi): "You've got a list based on my review right? do you want to do it now?" — go-ahead on phases 1+2.**
The loop got closed. In one pass, approved beat by beat: (1) **The wrap gate** — `doneAsIf` is gone; "You closed a gap ✓" renders only when the draft exists AND all criteria are ticked; an empty draft gets an honest amber "This task isn't done yet — go back and write it, or move on and accept the gap"; `markDone` (sidebar ✓, briefing chips, files-built counter) now requires a non-empty draft, so skipping stays legal but is never recorded as a win. (2) **The reshuffle** — her grammar revision: Try → Draft → Coach, so the self-check and review react to a draft that exists; Try became job-AND-bar (steps + done-when + criteria + watch-fors up front); the □ glyphs that looked like dead checkboxes became numbered steps. (3) **`/api/coach` is real** — the "AI review is coming" placeholder is deleted; a Haiku call grades the draft against the task's own criteria and red flags (met/thin/missing per criterion with quoted evidence, red-flag hits only when the mistake actually appears, 2-3 concrete next edits), button-triggered only, last review cached per task; the demo serves a canned state-honest sample so `?mock=1` stays zero-API. (4) **Tasks chain in state, not just narrative** — task N+1's Brief warns when the previous file is empty and QUOTES the user's own first real sentence when it isn't. (5) **The template button** — the empty-box killer: one click prefills the memo shape code-built from the task's own deliverable and steps. Verified end-to-end in the demo (empty path → honest wrap; filled path → review → earned gap-close → carry-forward quote) plus one live ~1¢ smoke test of the endpoint, which caught a red-flag over-trigger and got the prompt tightened. Bonus: a latent one-word bug — `Module` never destructured `focus`, so JSX silently passed `window.focus` (always truthy) and the moment dots were hidden even outside focus mode. Still queued: the prompt batch behind one ~$0.40 verification run, the un-teach scan, and the synthetic extract.

**Q (Sissi): "I already closed yesterday's web page." — which exposed a spend trap in the cache design.**
The gen-cache key hashes the full payload *including the AI-extracted skill chips* — and extraction can word itself differently between sessions. So the same person re-pasting the same Persona-1 materials could miss their exact key and silently re-bill a full Opus generation. The plan itself was never at risk (localStorage survives closed tabs); the *route* to it was. Fix: a **spend gate** — on a cache miss, if any saved plan exists in the browser, PlanView stops before calling the API and offers a choice: "Load saved plan — free" (dated, with the plan's own hook line) or "Generate a new plan (paid)". Verified live: seeded a saved plan, walked the real form with non-matching inputs, the gate appeared instead of a paid call, and the free load restored the plan *with* all prior workspace progress riding along. No accidental $0.40 ever again.

**The full-plan review ends at exactly 101 items — and the batch lands in one write session.**
The review reached 100% coverage (briefing, 5 tasks × 8 beats, readiness project, all on live output) and produced a clean verdict from both reviewers. Codex: teaching better than most paid RWE training, integrity architecture holding, one substantive gap — "the teaching is done; the only thing left in this product is the data." Sissi (item #101, and the sharper cut): the plan sells job-world time for a workspace-time product — "I don't even feel like it needs 90 days, only 3 hours is enough." With her go-ahead, everything shipped at once while she was out:
- **Door C — givens become real.** The review's longest-running wound (eight phantom filenames across five tasks) closed not with a synthetic dataset but with `/api/materials`: on demand, the model writes SMALL internally-consistent synthetic stand-ins for each task's givens (a 20-30-row extract, a filled dictionary), seeded with the module's own traps so they're discovered, not asserted — labeled synthetic, user-triggered, cached, field-agnostic because they're generated per plan. Live smoke test produced a 28-row extract whose dictionary even taught the billing-vs-service-date nuance unprompted. The plan's own Observe phase ("read a completed spec, reproduce the counts") had described exactly this fix (#100).
- **The two-clocks fix (#101).** Timeboxes now mean workspace minutes (30-60/task, the road sums to hours); the horizon is explicitly job-ramp context. Plus ~25 prompt-contract rules from the review: dependency order as a hard rule, explicit cross-task callbacks, coherence (criteria cover every step, checks test the concept), the check quality bar (scenario stems, smart distractors, length-matched — built from the one check that worked), matched criterion↔red-flag pairs, name-the-instrument/limit/shape, qualifiers ride with claims, ask-your-team never asks what the plan teaches, cold-start guards, "task" not "module."
- **Code batch:** type-aware draft templates (spec/table/memo — the placeholder bug that hit all five tasks), all drafts honestly .md, coach reviews now hunt the concept's own traps, prediction-framed self-checks, watch-fors live only on Try, final-task wrap gets capstone phrasing (the "next task builds on this file" string on task 5-of-5 was the old disease caught in the new fix), "project is assembled" only when it is, and the #64 in-flight lock — a reload during generation now routes to the spend gate instead of silently re-billing (the leak had plausibly cost two generations).
- **The un-teach scan (#55)** joined the background checker: a senior-practitioner pass over the taught content hunting the "fine for a lesson, dangerous on the job" class that the review caught once per module (lab claims ≠ lab values; first fill ≠ initiation; metformin ≠ diagnosis confirmation).
All verified in the demo (materials generate with seeded traps, spec-shaped template on the spec task, all three wrap states honest, coach flow intact) plus one live materials call. What remains is hers: one paid Retry on Persona-1 to verify the prompt batch against the 9-point checklist in `revise/review-consolidation.md`.

**The feedback batch ships: the product now talks back in the right voice.**
Six pieces, one session, all demo-verified plus two live tests:
- **Purpose-aware coach tone** — the sharpest idea from the feedback list, now real: verdicts for starting-role and interview (which now also judges "would this answer land in the room, and does it survive the push?"), a REFLECTIVE mentor for career-move, nothing for curious. Live test of the reflective branch was the day's best output: it mirrored the learner's own words ("precision was satisfying, you lost track of time — that's embodied data, not interpretation"), separated evidence from imagination, and asked instead of correcting ("is 'scared of starting over' a deal-breaker or a temporary ego adjustment?"). Pass/fail on "does this fit me?" would have broken the lenses; this keeps them.
- **The draft linter** — a zero-cost live fact spell-checker: cite a file, code, or patient ID that isn't in your materials/canon and an amber strip names it within a second ("Cited, but not in your materials: bogus_file.csv · E99.9 · M999" — and it correctly passed the two real citations in the same test). The phantom-artifact class, now caught at the keystroke.
- **"Discuss this review"** — a coach verdict hands itself to the assistant panel as an auto-sent seed; the bounded conversation the feedback list wanted, for free off last session's build.
- **Canon-to-coach** — the grader now receives the world's fixed facts alongside the materials.
- **👍/👎 on every beat** — the OTHER direction of "feedback system": users→product. One tap logs which beats work; a 👎 takes an optional "what's off?" note (stored plan-scoped, capped, backend when accounts land). Ten users from now, this replaces a 101-item manual review.
- **Tap-a-term** — key terms are chips; tap for the plain meaning inline. The glossary, one tap from the prose it serves.

**Q (Sissi): "Next: a feedback system and an interactive system — and check this Phase-A prompt draft, borrow what's valuable."**
Adjudicated both against the real codebase. The feedback list's #1 priority ("make Coach content-aware") was already shipped and acceptance-tested — the useful residue was four genuinely new pieces, now queued: purpose-aware feedback TONE (verdicts for role/interview, reflective mirroring for career-move, nothing for curious — pass/fail on "does this fit me?" would break the lenses), a zero-cost draft linter (cites-a-code-not-in-your-data, live), "discuss this review" (coach verdict → assistant panel, pre-seeded), and canon-to-coach. Plus the missed reading of "feedback system": users→product feedback (👍/👎 beat chips feeding regeneration and her telemetry).
The Phase-A prompt draft: mostly a clean mirror of decisions already shipped — but three borrows landed same-day: **timeEstimateMin as an integer** on every task (honest denominator for budget math and the tracker, replacing regex-parsing of prose timeboxes), **trims[] as structured output** (runway cuts now render on the roadmap: "Deferred to fit your runway — real gaps, honestly cut for time, not forgotten"), and the best one — **the entitySheet moves to PLAN generation** (the canon is defined at birth, so worked examples and practice materials finally derive from one world; the P001-vs-M001 seam closes architecturally). One firm rejection: the draft's unit-count clamp bands ([3,7], [4,12]) — that's budget÷unit-time with quotas, which quietly re-imports the always-5 disease; gaps set the count, period.

**Q (Sissi): "Why does every task have the same structure? It's boring, and the questions you ask are not valuable at all."**
Both correct, one root: the 8-beat grammar was validated for ONE task and repeated five times without ever being designed ACROSS tasks — and it treated the task-5 learner as the same person who started task 1. Three fixes, shipped:
- **Scaffolding fade**: task 1 teaches in full; middle tasks compress to what's NEW ("you know how claims think now"); the final task is near-pure production — empty fields make beats disappear, and that shrinkage IS the reward. The plan visibly takes the training wheels off.
- **Task archetypes** (new schema field, one string): learn_and_do / critique (find the flaws in a handed artifact — QC is half the job) / shadow_reproduce (reproduce a completed example — the real rite of passage) / plot_twist (the stakeholder changes the ask mid-task). No two adjacent tasks share a shape; a header chip announces it ("find the flaws", "expect a twist").
- **Question genres**: the always-MCQ ritual demoted — explain-back, predict, and spot-the-flaw are FREE-TEXT, typed and graded against the generated key via the coach endpoint (~1¢); MCQ survives once per plan at most (and as rapid-fire in interview mode). Recognition tests nothing; production does. Ledger #24, finally cashed.
Verified in demo: MCQ path intact on task 1, the free-text path live on task 3 (typed answer → "Close — but thin" → the key revealed). This was the last of the four same-shit complaints: same plan (fixed by grammars), same length (fixed by gaps), same task shape and same questions (fixed here).

**Q (Sissi): "Why is it always 5 tasks? Why does 'interview' change nothing? The whole frame is so fixed — why is this personalized??????"**
The most product-defining challenge of the project, and she was right: purpose changed the prose, timeline changed nothing, and the depth band's "4-6" was just "5" wearing a disguise. Her redesign directive, sharpened over three exchanges: **stops = the actual gaps between THIS background and THIS goal, fitted to the actual time — and purpose picks the grammar, not the adjectives.** Then a brainstorm she greenlit whole ("all of it I love it"), and one big build:
- **Gap-derived count.** No bands, no quotas, an explicit anti-middle rule: a near-expert gets a 2-stop road ("done Thursday"), a beginner gets 8 — the road's LENGTH is now evidence the background was read. Time budget fits the gaps both ways: too many → keep the job-critical ones and defer the rest BY NAME; too few → never pad, finishing early is a feature. The roadmap now says the quiet part: "— so this road has no stops for what you already do. Your background just made it shorter."
- **Four purpose grammars, one schema** (the grammar-limit wall forbids four schemas — fields REINTERPRET instead): starting_role stays the job simulation (Day-One Pack framing, week-zero/week-one split); interview becomes DRILL (units = concepts they'll grill you on, model answers, pushback drills, resume-anchored behavioral answers, defend-the-gap, cram ordering, an answer bank, a mock-interview capstone); career_move becomes ORIENT-THEN-DECIDE (evidence ledger, enjoyment-as-data, a counterfactual stop, decision-brief capstone); curious becomes A TASTE (≤3 stops, one-surprising-thing contract, myth-vs-reality, no homework beats, ends at a DOOR). Render: beat identities per purpose (Question/Answer/Rehearse/Bank it…), curious drops coach/draft machinery, the wrap becomes the door.
- **The time tracker** — active minutes only (tab visible, task open, input in the last 2 min), "⏱ 23m worked · ~3h planned · on pace" in both headers. The timeline makes a promise; the tracker shows it being kept.
- **The split-pane assistant** — her "read on the left, ask on the right": a docked panel off the Toolbox rail (✳), every message auto-carrying the current beat, task, materials, draft, and world canon; three quick actions (Explain simpler / Another example / Quiz me); the plan's honesty contract inherited verbatim. Live smoke test: asked why a code isn't proof of disease — it answered from the page AND cited M002's actual asthma row from the practice materials.
- **Language rules**: home-vocabulary derivation (every new concept lands in their world's words once) and output-language honoring ("队列定义 (cohort definition)" — prose in their language, field terms kept in English with a gloss).
The rest of the brainstorm (four visual roadmap identities, mock-interview runner, post-interview loop, exports, form-free curious, purpose-ladder handoff) is specced in `revise/purpose-grammars-spec.md` and dated in TASKS.md. Verification day: one interview-purpose generation is the before/after benchmark.

**Q (Sissi): "Reverse the dig honesty rule — offer sparks freely; the push is the enforcer, not a lock."**
Four commits after shipping the dig honesty guard (`886fe43`: *"hints range wide, sentences must trace to the user's own material; a hint never carries its own answer"*), Sissi ruled the prohibition wrong — banning example-sparks left the freeze user, the exact person dig exists for, staring at a blank screen. The old rule bundled two different things under one hammer: an *invented fact attributed to the user* (a lie they can't defend) and *an example offered as inspiration* (the thing that unsticks them). Only the first should have been banned. The replacement is a **stance, not a lock** (`revise/2026-07-18-dig-spark-stance.md`): dig offers sparks freely (examples, other people's answers, suggested motivations, STAR frames), *recommends* provenance once and plainly (a borrowed answer breaks under a push — you know the words, not the joints), and enforces nothing — because **banking a borrowed line is the user's right, and locking it would only hide the cost.** What actually protects them is that the push is real: a recited answer meets the room's follow-up here, in practice, first, and the coach notices recitation *at the push*, never by policing what dig offered. The one hard line that survives: dig may never *assert an unclaimed fact as the user's own history* — offer-as-spark is always fine, assert-as-their-fact never is, and the test is who owns the sentence. Reversed the `INTERVIEW_DIG` block in `/api/assist`, kept the material sources (resume + diagnostic answers) as what the user's own claims are grounded in, and swapped the zero-API lock to test the new line instead of the old ban. The first live probe caught the reversal not landing — the assistant still refused to hand over an example, because the base *"don't do their work / hand the pen back"* rule was fighting the new permission; a clause making the stance explicitly override that reflex for sparks fixed it (second probe: *"I can offer you a spark — but let me build it from your stuff first"*). Two guards recorded for the speak-runner build: the gentle tone dial must not soften the push for a borrowing user (it's now the only fragility signal), and the make-it-yours nudge must be visible once at banking time. Scope was the rule reversal only — the dig UI (toggle, "Say this in English", tap-to-notes, cross-question retrieval) and the storybank stay parked, still being designed.

**Q (Sissi): "Check Diagnostic and Triage — am I all set before the next stage?"**
An audit of the two pre-generation interview stages against their specs (`triage-spec.md`, `voice-input-honesty-spec.md`, `q2-relevance-gate-spec.md`) and the closed ADRs (0002 retake storage, 0005 freeze, 0006 deletion). The verdict: both are **functionally built and wired end-to-end** (door → intake → diagnostic → triage → generation; the triage `priority[]` rides the instructions block, the diagnostic baseline persists browser-local, no-audio kept). What's NOT finished is mostly Sissi's call — the Q2-relevance live gate (hers to run; the diagnostic isn't "shipped" until it passes), the trust-copy debt (the standing save line should name takes/pauses/deletion; ADR-0002/0005/0006), and the ADR-0006 deletion path (decided, deliberately deferred until persistence grows beyond browser-local). Three fixes were pure code and shipped now: (1) a **stale-cache correctness bug** in `TriageView` — the saved-priority restore fired for *any* persisted order, so re-answering a question under the same interview meta let a stale non-corrected order shadow the fresh diagnostic read; now only a *user-corrected* order persists across revisits, and a non-override is always recomputed ("we interpret; you correct" — the correction is what persists, not our first read). (2) **ADR-0005 §5 honored** — the 10s freeze threshold ("the number most likely to be wrong") is now a named `FREEZE_MS` constant, not a literal, alongside the sibling silence thresholds. (3) The freeze ADR **closed into a test** instead of prose: zero-API locks in `check-fixtures.mjs` assert the named 10s constant and that the freeze lifeline keeps both its gentle and neutral registers (ADR-0005's own named reference test case for tone-dial coverage). Verified: checker green (14 checks), lint clean, app + intake route compile with no console/server errors.

**Q (Sissi): "Land the ADR-0006 / storybank reconciliation."**
A documentation-landing task (no storage layer exists to build against — the point was to decide while it's near-free). Storybank derives claims from the same transcripts ADR-0006 deletes, and the two artifacts collided on granularity: the bank is per **user**, delete is per **plan**. The reconciliation: **a claim's provenance tier is derived, not stored** — a fold (`max(event.tier)`) over an append-only log of plan-stamped provenance events, computed at read time. Deleting a plan deletes that plan's events, so tier recomputes *downward* because the observation that earned it is gone — the only downward tier movement storybank §3 permits (you can't confirm your way up or argue your way down). This lets the bank stay per-user while delete stays per-plan: the plan-stamp on each event is the join. Recorded as an **amendment block appended to ADR-0006** (survivor rule — a claim lives only if it keeps an event outside the deleted plan; plan delete is erase-strength, not tombstoned; the resume is a per-user writer whose `lifted-from-resume` events carry a null plan and need their own delete path) plus a new design note `revise/2026-07-18-storybank-provenance-events.md`. `OPEN.md` gained one behavior fork (does the §5 tombstone re-offer extend to resume re-seeding, or do removed claims silently return on a resume update?); the two questions this settled (per-plan-vs-per-user scope, deletion-model unification) weren't tracked in OPEN.md, so there was nothing to remove. No storage, schema, UI, or fixtures built — the new checker fixtures are recorded as required-at-storybank-build-time, and storybank's own forks 1–5 were left open.

**Q (Sissi): "Post-audit cleanup before the drill build."**
Four items off the Diagnostic+Triage audit. (1) **Trust copy — drafted, not shipped.** The standing save line describes a system about to stop existing (drill retains multiple takes + scores pauses; storybank adds a persistent per-user bank; plan delete is no longer total). Both tone registers drafted in `revise/2026-07-18-trust-copy-draft.md` for approval — the hardest clause to keep honest is "delete your plan clears everything," which the ADR-0006 amendment makes false. Ships with drill, not before (the seam rule, in reverse: no clause true-in-copy before it's true-in-code). (2) **Triage stale-restore fix — on the right axis.** The earlier fix (`399d885`) gated restore on override-*ness*; the real failure axis is *staleness*. Now the restore keys on a **fingerprint of the diagnostic read** (the four per-axis verdicts + the Q2-skip flag) — a pure `diagnosticFingerprint` + `triageRestoreDecision` in `lib/triage.js`, zero-API-tested. Same read → restore the correction; changed read → **re-offer** it ("you reordered these last time — but your answers changed, same call?"), applying the user's chosen *order* to the *fresh* read's rows, never silently restoring a stale order over a different weakness profile and never silently discarding a deliberate correction. The re-offer-vs-discard branch was Sissi's call (she chose re-offer — "we interpret; you correct" means a correction shouldn't vanish unseen). (3) **triage-spec corrected to the code, not the reverse:** the honest-expectations plant is top-dimension only — rendering it per-dimension would re-broaden exactly what triage just narrowed; the rationale is now inline so it can't be re-litigated as an oversight. (4) **G7 closed as neutral** → `ADR-0007`, with the rule that generalizes it: **tone dials on evidence, not on arrival.** A warm register at the cold Q1 opener is warmth unearned — the moments that legitimately dial tone are ones where something occurred (freeze lifeline, rough answer, delete confirmation); arrival isn't one. Intake-extracted gentle (from real vulnerability in the challenge text) still dials — that's evidence; only the no-signal default is neutral, locked zero-API on the intake fallback. Not touched (deliberately deferred/out of scope): the ADR-0006 deletion path (three doors, designed together later), G2 flat-line copy, storybank storage, the Q2-relevance gate (Sissi's run). Verified: checker green (20 checks), lint clean, app + intake route compile with no console/server errors.

**Q (Sissi): "Fix intake back-navigation and state persistence."**
Blocking the live Q2-relevance gate runs: a user in the diagnostic had no in-app way back to intake, and browser-back dumped them on the door, losing everything typed. Two changes plus one branch Sissi ruled on. (1) **A visible back control** on the diagnostic ("← Back to interview details") returns to the intake stage in-app. (2) **Intake fields repopulate** on return — `InterviewDoor` now seeds every field from the last draft the flow holds (resume already rode on the parent `background` prop); the user can change one field and continue without retyping the rest. (3) **No redundant paid call** — returning and continuing with the JD and resume unchanged reuses the existing intake bundle; `/api/intake` fires again only on a material change to the JD or resume (the two inputs Q2 is built from), so the validation loop can swap the JD between runs and change only what should change. The branch Sissi decided: when a JD/resume change re-derives Q2, a diagnostic answer already given against the old Q2 is **discarded — but acknowledged**, one line at the point of change in the loss register ("The job description changed, so the second question changed with it. Your earlier answer was to the old one."), no apology, no deterrent, no dialog. The `go()` overwrite that used to wipe *all* prior diagnostic answers on every continue now preserves them on an unchanged return and drops only the stale Q2 answer when Q2 actually changed. Verified live at zero API cost (a role-only intake returns 400 before the paid model call): the back control renders, role/company/round-chip all repopulate on return, and the network showed exactly ONE intake call across two Continues — the unchanged return fired zero and showed no acknowledgment; no console errors. The discard+acknowledgment path (which needs two real JDs to move Q2) is code-reviewed and is exercised by the Q2-gate runs themselves.

**Q (Sissi): "Put Back at the bottom-left, Continue on the right — same on the other pages."**
The back control had moved to the top of each step; Sissi wanted the footer pattern the onboarding ReviewScreen already uses (Back bottom-left, primary bottom-right). Applied to the three interview-flow pages: InterviewDoor (← Back / Continue), DiagnosticFlow (← Back + Skip grouped left / Build right), TriageView (← Back to questions / commit). DiagnosticFlow has three controls that overflow the ~672px column, so its primary is pinned right with `ml-auto` (stays right even when the row wraps on mobile) rather than `justify-between`. Verified live at desktop and mobile widths: InterviewDoor and DiagnosticFlow render Back leftmost and the primary flush-right with no top-of-page back; TriageView mirrors the same verified two-button pattern. Lint clean, no console errors.

**The verification run passed, the review went to 100% twice, and batch 2 made the world hold together.**
Her paid Persona-1 run confirmed the prompt batch working on live output: minutes-not-days timeboxes, codes-before-cohort ordering, the washout taught as the centerpiece with P001 carried correctly across tasks, scenario-style checks (Task 5's "bigger sample → then the causal claim will hold" distractor punishes the power-vs-identification confusion — graduate-seminar test design), and bridges honest in BOTH directions (role-only run: universal register; persona run: her actual health-department resume, nearly verbatim). Codex ran the plan as the persona and walked out saying the exact thing the product sells: "I did a real piece of the job and it wasn't over my head." The coach passed the fluent-but-wrong acceptance test 4/4 — it quoted the M002 albuterol misclassification back verbatim.
What the run exposed was one level down: **the materials layer had no shared world.** Drug A was a metformin product in task 2, gemcitabine in task 3, and three different dose ladders across the plan; task 5's generated profile declared the data source "EHR" in a plan that taught claims for four tasks; generated code references twice paired real ICD codes with wrong meanings. Sissi's own verdict cut deepest: the plan felt thin and boring, and her instinct — real videos, real papers, real guidance — turned out to be describing a feature that already existed but was buried in a collapsed drawer she never opened.
Batch 2 (her go: "Yes"): a plan-scoped **world canon** — the first materials generation defines the entities (drug identity, code sets, data-source type, ID scheme) and every later task receives it as law (live-verified: brand, NDC family, strengths, IDs all held); a **reference-docs-must-be-correct** rule plus an Opus fact-check pass on coding references (live-verified: all twelve E11 subcodes correct after the pass); materials **auto-generate** on arrival (even Codex misread the pre-click state four times — every user would), render CSVs as **real tables**, carry download links, and guard Regenerate behind a confirm when a draft exists; the draft template button now prefers **the plan's own generated template**; the Model beat got the **compact-model hoist box** (5/5 tasks had the wall) and a **"From the field" verified anchor** surfaced where the concept is taught — plus WEB_AUGMENT back on and a select-stage prefer-the-anchor rule, which together answer "thin and boring" with real, catalog-verified field artifacts; the coach now receives the actual materials so empirical claims are checkable; "(from task N)" givens get annotated with the real file and its real state. The in-browser data workspace (DuckDB-WASM — her "work directly on the data" idea, and the concrete form of the long-parked 模拟软件) is specced in `revise/data-workspace-spec.md` for its own session, and TASKS.md's honest ledger got the full talked-never-did refresh.

**Q (Sissi + Codex, round 2): the mock-mode confusion, then the real cold-start run.**
Her "role-only" screenshots turned out to be the DEMO being served against real inputs — `lb_mock=1` had persisted from old demo links, so the sample plan's Persona-1 content (epi background, Meridian) looked like a wild hallucination from a role-only input. It wasn't; no model had run. Then she ran the real thing: a genuine role-only generation — the cold-start test, answered early — and the live generator **passed the hard part**: "✓ Starting fresh," no invented background, no invented employer, horizon labeled "assumed default." Codex's remaining catches were real and went on the ledger: the conditional-wearing-a-checkmark ("✓ *If* you have ANY spreadsheet experience"), a genuine dependency-order bug (cohort definition sequenced before the codes it's made of), beginner depth calibration (confounding adjustment at "1–2 days" for a fresh starter), and timeboxes still calibrated to an epi persona. One hardcoded cheque got fixed on the spot: the roadmap's "Nothing on this road assumes anything you don't already have" — a promise the app printed regardless of content — scoped down to the defensible "each stop is built from the one before it."
The day also bought two pieces of spend armor the hard way: (1) Claude's own test fetch with an empty `{}` body sailed past the plan route's validation and billed ~two real generations — `/api/plan` now refuses effectively-empty payloads before touching the API (0.18s, $0, tested); (2) with two real plans now saved in her browser, the restore gate became a **picker** — every saved plan listed with date, hook line, and task count, each loadable free, the paid path explicit at the bottom. Also logged: refreshing mid-generation double-bills (the cache only saves on completion) — an in-flight guard is on the ledger.

**Q (Sissi): "Interview should be the highlight — can the two-question diagnostic build trust?"**
Codex implemented the next interview-stage pass in two layers. First, the diagnostic got the trust guardrails: a short "map from you, not a template" frame, explicit Q2 partial skip ("the map loses its substance read"), a Q2 receipt guard that falls back to an honest standard role question instead of pretending a weak citation came from the posting, and softer gentle-tone contract copy. Then voice shipped as a reusable `VoiceInput`: browser Web Speech when available, typed fallback always, transcript confirmation before grading, no-audio privacy copy, delivery metrics (duration, WPM, fillers, pauses, false starts), freeze nudges, and Q2 skip from the dead-air lifeline.

The first real browser test exposed the right kind of embarrassment: Codex's in-app browser reported enough speech support to show "Start speaking," then failed at runtime and left the user in the voice panel. Fixed immediately: a failed mic attempt now disables Voice for that browser session, switches to Type, and says to open Chrome/Edge for mic testing or type here. Final trust-copy pass: no hard timer on the two questions; Q1 uses tone-aware guidance ("most good answers land around a minute — don't watch the clock" vs. gentle "walk me through it naturally"), voice/type copy is detected instead of conditional, and confirmed transcripts + final coaching signals are saved browser-locally for the plan with a plain promise: no audio stored. Earlier take history remains session-only unless/until a future coaching disclosure makes persistence kind instead of surveillant. Verified by production build, fixture check, and clean dev-server restart after respecting the `.next` cache rule.

**Q (Sissi): "Move to the next stage — build Triage v1 and the output contract."**
The diagnostic now pays off before generation. Codex added a post-diagnostic **Triage** stage: three rows (substance, delivery, the thing the user named), a confident "biggest lever" call, the humility seam ("from two answers, so first read"), and the correction door as a real reorder control. Ranking is pure code in `lib/triage.js`: `weakness × round relevance`, with round weights for recruiter/technical/hiring-manager/case/panel/not-sure, and the named challenge always included so the tool cannot rank away the user's dread. Runway now forks volume inside the triage copy (tomorrow = one lever, few days = top 2-3, weeks = full map) while the tone dial keeps warmth orthogonal — fast is not cold.

The output contract ships without a plan schema change: `TriageView` emits mutable `priority[]` (`dimension`, `rank`, `rationale`, `source=computed|user-override`) into the same steering-notes block as diagnostic results, persists it in localStorage as the adaptive seam for later drills/mock re-ranking, and the plan prompt gained one narrow rule to honor `TRIAGE PRIORITY`, especially user overrides. `revise/triage-spec.md` is now the durable design record; `TASKS.md` marks v1 built and leaves the Q2-relevance live gate open before calling the diagnostic fully shipped.

**Q (Sissi): "Build Question Map item #4, but not the blocked model beat."**
Codex replaced interview-purpose question-kind archetypes with the new Question Map taxonomy: each interview unit now carries flat `section` and `tag` strings, while non-interview task archetypes stay intact. The intake door now separates round step from interviewer kind, so "first round with an exec" is legal and the prompt can weight fit/capability/judgment from the room instead of a broken round-label table. The workspace renders the map with receipts, start/named/blind-spot tags, prep-order vs interview-order toggle, non-skippable named/blind-spot questions, and a questions-to-ask-them block from `askYourTeam`. Demo mode got an interview persona and fixture so the map can be checked without paid calls; §7's model-answer beat stayed untouched.

**Two honesty holes in the voice diagnostic, closed the way the drill loop will inherit them.**
Typed answers still carried pacing-shaped keys (`durationSec: null` and friends) and a delivery instruction that only half-guarded against speed critique — and mid-answer dead air had no defined behavior at all: the browser's own speech timeout would quietly kill a take, which is an auto-stop wearing a shrug. Fixed both in `VoiceInput`: typed metrics now contain no pacing keys at all (absent, not null), the typed UI says plainly "typed answers are read for structure, not delivery speed," and the coach is told to ignore any seconds-wording a generated delivery key smuggles in. On the voice side, the decided freeze rule is real: 10 seconds of mid-answer silence — with interim speech, false starts, and "um" all resetting the clock — brings a tone-dialed lifeline that re-anchors to the question (never "are you still there?"), recognition restarts under the browser's timeout so only "Stop and confirm" ends a take, and freezes ride to the coach as delivery signal (`freezes_10s_plus=N`). The lifeline's registers are static strings wired to the intake tone dial; the no-signal default (neutral) is G7's open question and is named as such in `revise/voice-input-honesty-spec.md`, not silently decided.

**Q (Sissi): "Record the Q2 derivation fork from the live gate."**
Live Q2-gate validation exposed a design question, not an implementation task: a correctly posting-derived Q2 can still be too easy if it lands on the part of the posting the resume already proves. Recorded the open fork in `OPEN.md` as posting-only vs. gap-targeted derivation, with the explicit distinction from the attribution bug where resume text was mislabeled as posting text. No code or spec files changed.

**Q (Sissi): "Implement the reuse fingerprint and receipt attribution handoff."**
The intake reuse guard now keys on the normalized `/api/intake` payload fingerprint instead of a hand-maintained JD/resume list, so seniority, round, interviewer kind, and any later payload fields cannot silently reuse a stale Q2. Re-fetch and Q2 discard are split: a changed payload re-fetches, but the prior Q2 answer is discarded and acknowledged only when the returned Q2 text actually changes and there was a real prior answer (a skipped Q2 stays quiet). Receipt attribution is stricter in the two separate places it exists today: intake/Q2 verifies the receipt against the posting document before keeping a role-specific Q2; the question-map path now drops generated interview questions whose named receipt is not found in that named source rather than relabeling a wrong-source quote. The two guards remain separate for now; they should probably converge later around one receipt parser once the map/source model is more explicit. Zero-API locks cover fingerprint normalization, seniority edits, discard-vs-refetch, skip-Q2, and the live receipt regressions.

**Q (Sissi): "Route the map receipt fallout and Task A findings."**
`OPEN.md` now records the map receipt failure posture as fallback-over-silent-drop: dropping keeps "all remaining questions are traced" true only by hiding what was lost. The map still has three open sub-decisions before build work: how to label fallback questions, when a high fallback rate becomes a map-level honesty message, and whether fallback content stays generic-for-role or anchors to the thin posting without slipping back into misattribution. A second fork records that the map needs its own validation instrument because the Q2/intake guard and map guard are not shared. The chat-session findings file also notes a second consequence of PDF resume upload: unstable extraction text would churn the intake fingerprint and re-fetch every touch.

**Q (Sissi): "Measure the drill speak-runner cost before Session B."**
Codex ran the gated cost probe only — no speak-runner build. The measurement script priced the full paid loop (push generation + grade/feedback + one tap-to-notes condense; Web Speech transcription is free) across short, typical, and long answer lengths using real Haiku 4.5 calls and the current route prompt shapes. Result: **0.7639¢-0.8477¢ per full drill loop**, with only **0.0838¢** spread across answer lengths. That is decisively bundle territory, not live-meter territory; the aggregate can be disclosed once, then the user should be allowed to practice without a per-drill price tag. Full table and caveats live in `revise/2026-07-18-drill-cost-probe.md`.

**Q (Sissi): "Build the storybank persistence track, not the speak-runner."**
Codex built the Path A storybank data layer as a new module only: an append-only provenance-event log, confirmation-gated claim entry, computed tiers (`max` over surviving events, never stored), grading attached to plan-stamped events, plan delete that purges events/grading and cascades zero-event claims, and a separate resume delete for null-plan resume events. The exported seam is deliberately plain (`bankClaim`, `getClaims`, `attachGrading`, `deletePlan`, `tierOf`, plus explicit deleters) so CC's dig UI and tap-to-notes work can call it without owning the storage model. The re-seeding re-offer fork stays open; this layer deletes resume-sourced events but does not decide whether replaced resumes re-offer near-identical tombstoned material. Zero-API locks in `scripts/check-fixtures.mjs` assert tier recompute, delete cascade, grading purge, resume delete, and writer/deleter coverage.

**Q (Sissi): "Finish drill today" — the merge backlog cleared, the last forks closed, the honesty pieces built.**
GitHub's `main` looked empty because it had sat at Jul 16 while the whole Jul-17 arc — question map, triage, diagnostic hardening, voice honesty — lived on unmerged feature branches. First that got untangled: the question map (`c0fac5b`) fast-forwarded onto `main` and pushed; `main` on the voice-freeze branch merged in as the drill build base (the drill drills the map's questions, so the base needs both — merged, not rebased, to avoid forking the five commits shared with `codex/planview-density-polish`). Then Sissi closed the drill grammar's remaining forks in one pass and CC built the bounded, honesty-critical half. **Fork 6:** the interview `model`/`visual` beats ("Answer"/"Hear it") are gone from `BEAT_IDENTITY` and every consumer gates on the label existing — a fantasy answer shown before you speak contaminates, so it can never render even if the model emits a concept, enforced in code not prompt-trust (verified live). **Fork 4 (axis separation):** the coach prompt now holds a spoken-answer axis-separation rule — grammar/accent/fluency are delivery-only and may never lower the substance verdict, judged as if the transcript were cleaned into fluent English; `fixtures/coach-axis-l2.json` pins the L2 case (strong substance, broken English → substance met, delivery thin) and a zero-API lock keeps the rule from vanishing. This is the guard that lets full-sentence dig serve second-language users without a language collapse being misread as a knowledge gap. **Dig's back door:** the interview coaching conversation routes through the split-pane assistant, where a helpful bot writes the whole answer — so Rules 1 & 2 (hints range wide, sentences must trace to the user's own material; a hint never carries its own answer) now live in the assistant PROMPT, with resume + the two diagnostic answers wired into its context as the sources a sentence may trace to. **Decided and recorded (build remaining):** STT = browser Web Speech (free, transcription cost → ~0); push = an on-screen text interrupt, one per take, fixed-and-dumb in v1 (no adaptive escalation — that's G6, unneeded to ship one honest push); bank on existence (full take + push response + explicit tap), badge on quality (verdict-backed, and "survived two pushes in one take" belongs to the non-retriable mock); the Full-sentence help becomes a per-item "Say this in English" tap; reusability becomes cross-question retrieval, not a user-set marker. What's left is one focused build — the live `speak` runner that replaces the interview draft box, the multi-turn coach, the dig UI, tap-to-notes, the banking gate, and the cheatsheet — gated only by Codex's end-to-end cost probe. Full record: `revise/2026-07-17-drill-grammar-spec.md` (Jul-18 addendum).

**Q (Sissi): "Turn the drill REMAINING list into an ordered build spec I can review against."**
The drill grammar spec had all the rulings but no build order — hard to hand to a builder or
review a PR against. CC turned the REMAINING list into `revise/2026-07-18-drill-speak-runner-build-spec.md`:
an ordered, checkbox build (`0 trust copy → 1 speak loop → 2 multi-turn coach → 3 push →
4 dig UI → 5 tap-to-notes → 6 banking gate → 7 cheatsheet → 8 cost UI`), each phase naming the
real seams it touches (`VoiceInput` props, `drafts[i]`/`setTaskDraft` in PlanView, `/api/coach`'s
single-draft contract, `/api/assist`'s spark-stance prompt) and its acceptance criteria, plus a
fast PR-review checklist for Sissi. Two corrections baked in so a builder can't drift: the dig
criteria follow the **spark stance** (`bb23341`), not the superseded "sentences must trace" rule
the grammar spec's body still shows; and Phase 8 (meter-vs-bundle) is resolved to **bundle** by
Codex's just-landed cost probe (0.76-0.85¢/loop, ~0.08¢ spread — `8c22f3b`). `1→2→3` is a hard
chain; `4-7` overlap. Phase 0 (trust copy) and the green light remain Sissi's. This session also
diagnosed the two "generation failed / already in progress" screens as a dead dev server (not the
reuse-fingerprint change — `dba002e` is on the intake path; the plan route was untouched), verified
the flow healthy at zero cost, and drafted the OPEN.md G8/G9 map-receipt gates (landed by Codex as
`eb2d08d`).

**Q (Sissi): "Close the grading-disclosure gap and collapse the trust copy to one register."**
The trust copy draft enumerated what we keep — transcripts, takes, delivery signals, the story
bank, the not-total delete — but never that the **assessment** formed from an answer (delivery
scores + substance grading) is also kept. Added it as a must-be-true item and folded it into the
neutral copy's "what we keep" line: grading is **plan-scoped** — it rides the plan-stamped
provenance event and is purged with the plan, so it does NOT follow a claim into the per-user bank
and item 6's completeness claim stays true with no new delete door. Recorded that as a decision in
`revise/2026-07-18-storybank-provenance-events.md` (cross-plan scoring would buy improvement-tracking
that has no design and would force a score-without-claim delete door; revisit only if that capability
is wanted). The **Gentle register is deleted** — ADR-0007 (tone dials on evidence, not arrival) means
a disclosure whose facts are identical for every user has nothing to dial on, and two texts double
the seam surface where drift becomes an invisible trust bug; Neutral ships. New OPEN.md fork: grading
**shown-to-user** vs **stored** — storage is settled, visibility is not, and it does not block the
storage clause. Still gating: the copy ships with drill retained-takes + storybank persistence and
cannot ship until storybank has a surface for item 4 to point at. No green light. Docs/draft-copy only.

**Q (Sissi): "Path A — bundle storybank into the drill build."**
The trust copy discloses retained takes, a per-user story bank, and plan-scoped grading — none of
which exist in code yet, so by the seam rule the copy can't ship until they do. Fork: (A) build the
storybank + provenance-event model alongside the speak-runner so the copy ships whole, or (B) ship a
session-only drill v1 that keeps the current copy honest and defers storybank. Sissi chose **A**. The
build spec now carries two parallel tracks — the speak-runner (`1→7`) and a storybank track (`S1`
provenance-event model → `S2` confirmation-gated banking → `S3` grading-on-event → `S4` real per-plan
delete, CI-enforced per ADR-0006 + the delete-path debt) — joined by the trust copy, which **wires
LAST**, only once items 2/4/7 are true-in-code. Both hard gates are down (cost probe → bundle;
register → Neutral); what remains before a builder starts is Sissi's explicit green light and the
build/review split. Flagged in the spec: Path A is two features, worth splitting into a speak-runner
PR and a storybank PR that meet at the trust-copy wire.

**Q (Sissi): "Go" — Phase 1 of the speak-runner: the drill speaks.**
The interview artifact beat ("Bank it") no longer offers a typed draft box — it mounts the
live speak loop, built as `SpeakPanel` wrapping the one `VoiceInput` implementation the
diagnostic already verified, so the freeze lifeline, typed fallback, no-audio promise, and
take metrics arrive for free instead of being re-implemented. The confirmed transcript IS
the answer-bank entry: it flows out through the existing `onDraftChange` into `drafts[i]`,
so done-marking, the folder, the export, and the Score beat's "empty draft" guard all work
unchanged — verified live in demo mode (typed answer → "Saved · 19 words" → Score sees it →
survived a full page reload from plan-scoped localStorage). No template button on the speak
panel, deliberately: scaffolding injected into a transcript box would be graded as words the
user said, with metrics attached — dig supplies material; the transcript stays theirs. The
replay + self-read beat is the transcript read back deliberately (no TTS exists — fork 6
killed "hear it"), with an explicit read-it-back line once a take is confirmed. Delivery
signal ({metrics, takes}) lifts to the moments shell as SESSION-ONLY state — the live copy
promises "this session only," and persistence arrives with the trust copy + storybank, not
before (the seam rule) — parked where Phase 2's multi-turn coach will read it. Non-interview
purposes verified untouched: starting-role still gets the typed box + template button, no
voice toggle. Fork 6 re-verified live (Question → Rapid fire, no Answer/Hear-it beats). Lint
clean, 36 zero-API checks green, zero console errors across both personas.

**Speak-runner Phase 2: the coach learns to grade an exchange, not just a draft.**
`/api/coach` graded one static string; the drill needs it to grade take → push → re-speak.
The change is strictly additive: an optional `turns` payload renders as a REHEARSAL EXCHANGE
block (answers labeled before/after the push) with two new system rules — judge the WHOLE
exchange (criteria may draw evidence from any answer), and the post-push answer carries the
**survival read**: SURVIVED (held the claim with reasons, or adjusted honestly and said what
changed their mind) vs FOLDED (retracted without new information), where a fold is a composure
signal that lowers substance only if the retraction contradicts the speaker's own evidence.
When `turns` is absent, the single-draft contract is byte-intact — the diagnostic and typed-
draft callers send the same payload and get the same prompt, locked zero-API. The Phase-1
delivery signal also found its consumer: the Score beat now sends REHEARSAL DELIVERY METRICS
through the same context channel the diagnostic uses, mode-scoped ("if input=typed, pacing was
never measured — never critique a speed you did not observe") and delivery-only per axis
separation. Verified: empty body still 400s free; one paid Haiku call (~1-2¢) drove the
exchange branch live — the review judged both answers, called the push survived "with honest
adjustment... adds nuance rather than folding," and kept verdicts on-axis. Lint clean, 41
zero-API checks green (5 new locks: turns payload, single-draft contract, exchange/survival
rule, metrics delivery-only, Score-beat channel). Phase 3 wires the push UI that produces
real turns.

**Speak-runner Phase 3: the push is real — one per take, and it can't be re-rolled.**
The drill's pressure beat: after a confirmed take, "Face the push — one per take" fetches ONE
interviewer pushback from a new `/api/push` (Haiku, ~1¢), rendered as a text interrupt with a
second voice/type panel for the response; the exchange (answer → push → response) rides to the
Score beat, which grades the whole thing (Phase 2's contract). The push prompt pushes on the
weakest load-bearing claim of THEIR actual words and carries the generalized hard line — it may
question the candidate's claims, never manufacture new ones — locked zero-API alongside the
one-shot/no-escalation rule (G6 stays out of v1). If the model fails, a static fallback push
fires (`degraded: true`) — a generic push is still a real push; the drill never goes dead.
Demo mode got a canned `/api/push` BEFORE the button existed, because unmocked routes pass
through to paid calls (#58's leak class, pre-closed this time). The live-verify caught a real
loophole: the panel held the push in local state, so navigating Bank it → Score → back
unmounted the panel, forgot the push, and offered a fresh one for the same take — a
one-per-take violation and a soft escalation hole. Fixed by lifting the exchange to the
moments shell (survives beat navigation; a new task is still a new exchange) with merge-
semantics on the signal so a remount's null metrics can't clobber a real take's. Verified:
live push generation quoted the answer's actual inclusion criteria back and pushed on
recency bias (1 paid call ~1¢); empty answer 400s free; demo walks the full loop canned;
push survives navigation with no second offer; lint clean, 47 zero-API checks green, zero
console errors. Remaining in the track: dig UI, tap-to-notes, banking gate, cheatsheet (4-7).

**Speak-runner Phase 4: dig has a face — collect, don't compose.**
The dig UI lands on the Bank it beat as a strip above the mic: the per-task notes pane
(gather fragments, never required to compose — the accommodation for the user with no
confidence), the **Keywords / Full sentences** toggle (labeled by OUTPUT SHAPE, never by
capability — a toggle must not be a confession; default Keywords, and STAR-from-resume
arrives *assembled* only in Full-sentences mode, ruling D), and the per-line **"Say this in
English"** tap (ruling B — built for second-language users, who have the content and lack
the English). Each tap builds ONE first-person sentence from that note plus their own
material — live-verified: «vaccination project turnaround 6 weeks to 9 days county health
dept» came back as "I led a vaccination-records project at the county health department
that cut report turnaround from six weeks down to nine days," no preamble, nothing
invented (1 paid call ~1¢). The per-tap empty guard is honest and free: a line with no
substance gets "Nothing to build from yet — answer the hint first." client-side, before any
spend — verify-and-drop applied to prose. **Cross-question retrieval (ruling C)** ships as
one shared formatter: dig on question N passes notes from questions 1..N-1 into the assist
context, in both the tap and the split-pane conversation — the system knows what's
reusable; the user can't judge that at note-time. The conversation obeys the same toggle
(one control, both surfaces). The sentence result carries the banking-time register:
"Built from your note — make it yours before the room hears it," with Add-to-notes as the
explicit keep. Verified in demo (guard fires without a call; canned reply renders with the
make-it-yours line), lint clean, 52 zero-API checks green, zero console errors. Remaining:
tap-to-notes wiring (5), banking gate (6), cheatsheet (7) — Codex's seams for 5/7 landed
on codex/drill-notes-cheatsheet awaiting CC review.

**Codex slice: tap-to-notes data, cheatsheet, and bundle cost note.**
Codex built the pieces around CC's speak-runner lane without wiring them into `PlanView`: a new store-injectable `lib/drillNotes.js` for plan-scoped notes (`addNote`, `getNotes`, `deleteNote`, `deletePlanNotes`) with ADR-0006 writer/deleter coverage; a guarded `/api/condense` route that 400s empty text before any model call, asks Haiku for 1-3 own-content bullets, and degrades to `{ bullets: [], degraded: true }` rather than fabricating a note; a demo-mode `/api/condense` mock to pre-close the paid-call leak class; a pure `Cheatsheet` component that renders only passed notes/claims with Markdown export and an honest empty state; and a static `DrillCostNote` carrying the cost-probe decision (about a cent per full loop, bundled practice, no live meter). Zero paid calls this session; the locks cover notes round-trip/delete cascade, condense guard/never-invent/degraded fallback, demo mock presence, cheatsheet purity, and no cost running total. CC still owns the tap UI, storybank join, and PlanView wiring.

**Speak-runner phases 5-8: the loop closes — keep, bank, cheatsheet, and the honest cent.**
CC reviewed Codex's seams (merge `215b61f` — condense's free 400 + never-invent + degraded-to-
empty verdict all held; the Cheatsheet is genuinely pure, no fetch, honest empty states; one
improvement noted: a missing API key degrades condense to empty bullets instead of a 500, so the
keyless demo deploy stays honest) and wired everything into the drill. **Tap-to-notes (5):**
"Keep as notes" condenses the answer + push response into 1-3 bullets the user KEEPS — discrete,
individually deletable (every writer a deleter), listed in the dig strip as "Kept for the
cheatsheet," and folded into cross-question retrieval so material kept on Q1 surfaces when
digging Q4. An empty condense says "Nothing to condense yet — say more first," never a
fabricated note. **Banking gate (6, ruling A):** bank on EXISTENCE — a full take + a push
response + the explicit tap; the button stays disabled until all three are real, and interview
done-marking now keys on BANKED, not draft existence (auto-done on a draft would be doneAsIf).
The tap is the storybank confirmation: banking writes a said-aloud (tier 3) plan-stamped event
with the coach's review attached as grading (S2/S3 joined), plus a survived-pushback (tier 4)
event ONLY when the coach's own verdict says the push was survived — the badge is
verdict-backed, never existence-backed, and the demo run proved the negative case (banked, no
badge, because the canned review carries no survival read). The spark-stance obligation lands
where it was owed: the make-it-yours line is visible once, at banking time. **Cheatsheet (7):**
mounted on the interview workspace home under the map — pure assembly of kept bullets per
question, honest "Nothing banked here yet" for the other four, Markdown export; claims join
when the storybank UI lands (they carry no question index yet — noted in review). **Cost note
(8):** the probe's verdict on the drill surface — about a cent a loop, bundled, never metered
per take. Verified in demo end-to-end at zero cost: keep → 1 note in the drill store; bank →
1 claim + 1 event + 1 grading in the storybank; complete → "1 of 5 answers banked" moved by
the gate; 8 new wiring locks; 71 zero-API checks green; lint clean; no console errors. What
remains of the build is exactly one thing: Phase 0, the trust-copy wire — gated on Sissi.

**Phase 0 — the trust copy ships, and three clauses had to be made true first (Nov 25).**
Sissi gave the ship call. The wire itself was five minutes; the clause audit was the work.
Reading the approved Neutral copy against the code line by line turned up three promises it
would have shipped false. **"Every take, not just the last"** — takes lived in React state and
died with the tab, deliberately, because the OLD copy said "this session only"; so
`lib/takes.js` now keeps them per plan and per answer slot (replace-on-write, since VoiceInput
re-emits its whole list), the diagnostic baseline stores its take history too, and restored
takes ride back into the speak loop so the coach surface can still reference them — ADR-0002's
rule that nothing is persisted that can't be said back. **"Grading kept with that answer for
this plan"** — the coach review was stored at `lb_review_<taskIndex>`, no plan in the key, so
task 2 of a new prep read task 2 of an old one's grading and no delete could find it; it is
plan-scoped now. **"A story bank you can reuse from one interview to the next"** — storybank
made that true in storage months ago, but nothing could READ it, so the reuse half was copy
with no mechanism; `components/StoryBank.js` lists the answers you said aloud across preps,
with "Keep for this prep" pulling an earlier interview's story into this one's notes through
the same seam the dig and cheatsheet already read. **"You can delete a plan's data"** — the
known flag. `deletePlan` existed in the lib; no user-facing door did. `lib/planData.js` is now
the single statement of what a prep wrote (it sweeps by plan-key suffix, so a scopedPlanKey
prefix added later is covered without editing a list), and `components/DataDoors.js` is the
door, with the resume's separate door beside it and the third — delete one story — on the bank
itself. The confirmation says what ADR-0006 requires and in its register: the counts, the lost
"before" snapshot named as a loss, the surviving-story count with the survivor rule stated
plainly, erase-strength, and no question about why. **The bug live verification caught:** the
first real delete left `lb_time_` behind — the time tracker is an interval that outlives the
workspace render and wrote the record back seconds later. A silent survivor, exactly
ADR-0006 consequence 1, invisible to review and obvious the moment you watch storage. The
clock stops on a delete now, and a lock keeps it stopped. Verified in demo at zero cost: the
populated confirmation ("1 confirmed answer, 2 takes and their delivery reads, 1 kept note and
1 banked story go"), the delete itself (zero survivors after two interval ticks, another
prep's records untouched, the story grounded elsewhere still in the bank, the resume kept for
its own door), the resume door, and takes rehydrating as "2 takes kept as coaching signal."
106 zero-API checks green, lint clean, no console errors. The drill build is done.

**The review of Phase 0 found three things the locks could not see (Nov 27).**
Phase 0 shipped with 106 green zero-API checks, and three real bugs underneath them —
all in the same shape: the lock tested that a module or a surface was PRESENT, never
that the behaviour reached anyone. **The generated plan survived its own delete.**
`lib/planData.js` swept plan-scoped records by the `_<planKey>` suffix and argued in a
comment that this covers everything "because PlanView derives all of them through
scopedPlanKey". The generation cache does not: `lb_gen_<hash of the request payload>`
is written before a plan exists, so a refresh does not re-bill an Opus call, and its key
says nothing about the plan. It holds the whole plan. So a "real delete" left the
central artifact — the strengths and gaps built from the resume and the JD — sitting in
storage, and `savedPlans()`, which scans for exactly that prefix, offered it straight
back, against the door's own "nothing here will offer it to you again". The fix moves
the key derivation into `lib/planKey.js` so the writer and the deleter read ONE
definition, and sweeps the cache by the plan it HOLDS. **The confirmation denied data
the delete removed.** `countLine` only knew how to count answers, takes, notes and
stories; with none of those yet it said "There is nothing stored for this prep yet."
while the delete took the working state with it — and the receipt a second later said
"Removed: 9 stored records." A prep that has been opened always has records, so this
was the normal early state, not an edge case. The summary now carries words for each
record it removes ("where you were in each task", "what you asked the assistant"), and
a lock derives the known-prefix list from PlanView's own writers, so a new
`scopedPlanKey` prefix fails the build until someone gives it copy. **"Keep for this
prep" stored a sentence nothing showed.** The story-bank reuse wrote a note with no
question index, and all three readers key on one: the dig strip filtered it out, the
cheatsheet's `taskIndexOf` returned null and matched no section, and the assist context
bucketed it under `"null"` → `NaN` → dropped. The button still said "Kept for this
prep". Material kept for the PREP is now a thing each reader understands: a block of its
own in the assist context, a "Kept for this prep" section at the top of the cheatsheet
and its export, and visible on every question's kept list. The cheatsheet's assembly
moved to `lib/cheatsheet.js` so the lock can test the output instead of grepping the
component. Verified live in demo at zero cost: the reuse reaching the cheatsheet and its
Markdown, both confirmation shapes, the delete taking `lb_gen_` for this plan while
sparing another plan's and the in-flight marker, zero survivors after two interval
ticks, and the earlier prep's story still banked.

The two smaller ones went the same way — to a lib, so a check could call them.
**Take numbering**: `takes.length || 1` had been right for a list that always began
empty and became off-by-one the moment Phase 0 seeded it from storage, labelling a
typed answer with the LAST take's number. (It never reached the coach prompt: the
typed metrics line omits `take=` entirely. It was wrong in the stored record, not in
what the model saw — smaller than the review said.) The delivery read is now
`lib/delivery.js`, `nextTakeNumber` is the one derivation for voice and typed alike,
and the checker calls it. **The stale confirmation**: the door snapshotted its counts
on open, while the story bank sits directly above it and can change them — so a user
could agree to a sentence that had stopped being true. The counts are re-read when the
bank changes. 127 zero-API checks, lint clean, no console errors on a clean load.

---

## Where it stands

Input (real extraction, honest job-link reading) → a **single-surface onboarding workspace**: a briefing doorway, manager-assigned tasks walked as Moments, drafts accumulating as real files (states, timestamps, downloads), earned-only progress, and a derived-horizon readiness arc. A zero-API **demo mode** shows the whole thing to anyone. It degrades to honesty, never to fiction — and the palette spec now literally encodes that rule.

## What's still ahead

- **Layout foundation → visual design** — the two specced passes that dress the finished skeleton (`revise/layout-foundation-spec.md`, `revise/visual-design-spec.md`).
- **When the API balance returns** — verify the model actually writes good `northStar` / `comprehensionCheck` / `closesGapIndex`; build `/api/coach` into the waiting sockets (the Coach panel and the parked manager's-reaction reward).
- **Cross-session memory** — accounts + a backend, so the workspace remembers you across devices. The stickiness play.
- **The skill graph** — code-verified prerequisite ordering.
- **Deploy** — rotate the key, set a spend cap, ship a link.

## Architecture at a glance

The flow, once you click **Build my plan**:

```
input  → /api/plan         structure only: strengths, gaps, task-modules, capstone
       → /api/candidates   propose canonical titles → verify against catalogs
       → /api/select       pick task-relevant resources, scoped to the exact section
       → /api/augment-web   thin modules only: one official doc/course via web search
       → /api/check         over-teaching + first-task-viability supervisors
```

**API routes** (all server-side; the API key never reaches the browser):
`analyze` (resume → skills+evidence, field, sector) · `classify` (artifact type) · `read-link` (fetch/parse a job URL or honestly fail; extract fields) · `focus` (review-screen phrase) · `plan` (course structure) · `candidates` / `select` / `augment-web` (retrieval-first resources) · `check` (plan self-check).

**Key files:**
- `app/page.js` — input flow + form state
- `components/` — `BackgroundSection`, `HeadedSection`, `GoalsSection`, `TimelineSection`, `ReviewScreen`, `PlanView`
- `lib/ai.js` — Anthropic client + model constants (`MODEL` = Haiku for cheap calls, `PLAN_MODEL` = Opus for plan/select)
- `lib/verify.js` — resource verification (Open Library, OpenAlex, web search)
- `components/MockGate.js` + `lib/mockResponses.js` — demo mode (zero API)
- `lib/moduleCheck.js` + `fixtures/` — static plan-quality checker + golden inputs
- `lib/constants.js` — pools, options, and the `WEB_AUGMENT` toggle

**Knobs:** `WEB_AUGMENT = false` (in `lib/constants.js`) for fast/cheap runs · swap `MODEL`/`PLAN_MODEL` to trade cost vs. quality · `ANTHROPIC_API_KEY` lives in `.env.local` (gitignored).

## The one-line takeaway

The product got good because it got tested honestly and the problems got named plainly. Keep doing that.
