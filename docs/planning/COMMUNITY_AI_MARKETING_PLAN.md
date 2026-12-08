# Community → AI Loop: Landing Page & Guided Tour Plan

> **Goal:** make "the public's findings train the AI" the first thing a visitor understands about Spectra, not a footnote at the bottom of the page.

**Status:** plan only, no code changed. Grounded in the current tree (2026-12-08, branch `main`, uncommitted landing-page work in `MissionLaunchpad.tsx`).

---

## 1. Why this is the differentiator

Every citizen-science app asks people to look at data. Almost none reuse what the crowd found. Spectra can:

1. **Find** — blink real multi-epoch SPHEREx cutouts.
2. **Publish** — post coordinates, tags, and verdicts to a public forum.
3. **Train** — turn those public labels into real PyTorch class cards.
4. **Export** — ship downloadable `.pt` weights and `Community Product` data products.

That is a closed, verifiable loop. It is the answer to the strongest objection a judge has: *"why won't this die after the demo?"* — because every visitor makes the model better.

**One-line positioning:**

> **Other sky tools show you the universe. Spectra turns what you find into the model that finds the next one.**

---

## 2. What already exists (and what is wrong with it)

| Surface | Current state | Problem |
|---|---|---|
| Hero (`MissionHero.tsx:48-50`) | One trailing clause: "…then your shared findings help train Spectra's open sky AI." | Buried at the end of a 3-line paragraph; no visual or CTA. |
| Landing section (`MissionLaunchpad.tsx:141-227`) | A full 3-step `#community-ai` section exists (Explore → Publish → Train) with 2 CTAs. | Placed **5th of 6**, below discoveries/pillars/pattern primer. Most visitors never reach it. |
| Footer (`MissionLaunchpad.tsx:280`) | Correct `Community Product` disclaimer. | Good; keep. |
| Guided tour (`walkthroughSteps.ts`) | Loop mentioned in Welcome (1 clause), Forum (2 cards), AI Studio (5 cards). | Split across chapters; no dedicated "this is the loop" moment; hero copy does not promise it. |
| Tour chrome (`WalkthroughOverlay.tsx:492`) | Hardcodes `Ch x/7`. | Any new chapter must update this and `WALKTHROUGH_CHAPTERS`. |

### 2.1 Truthfulness gap — fix before amplifying

The marketing copy currently outruns the code:

- Studio training reads **only** `ml_labeled_examples` (`backend/admin_ws.py:518-545`).
- Community forum notes enter ML **only** through the separate SFT JSONL export (`backend/ml/trainer.py:1481-1490`, `GET /api/admin/sft-dataset`).
- Public `POST /api/classify` and forum votes write `classifications` / `preview_metrics`, but **no path imports them into studio class cards**.
- The tour already claims `+ Add Sky Sample` pulls "objects the community already tagged in Discussions" (`walkthroughSteps.ts:319`). That is not implemented.

**Rule:** do not amplify a claim until it is true. Section 3 wires it; Sections 4–5 market it.

---

## 3. P0 — Make the claim real (prerequisite)

### 3.1 Public loop-stats endpoint

`GET /api/community/loop-stats` (no auth, 60 s cache) backed by Postgres counts:

```json
{
  "public_findings": 0,
  "community_labels": 0,
  "models_trained": 0,
  "models_exported": 0,
  "verified_findings": 0,
  "last_label_at": null,
  "provenance": "Community Product"
}
```

Sources: `discussion_threads`, `classifications`, `ml_labeled_examples` where `source LIKE 'community%'`, `ml_training_runs`, export counters. Keep it public and read-only; no observer data.

### 3.2 Community → label import

`POST /api/admin/community/import` (idempotent, dedup on `thread_id`):

- Pull threads with a `classification_vote` or a recognized hashtag (`#mover`, `#variable`, `#ice_source`, `#blend_artifact`).
- Map vote → studio `class_id`, store `source='community'` (or `community_verified` when `moderator_verified`).
- Persist `thread_id` + `ra/dec` + `section_id` so the sample is auditable.
- Return `{imported, skipped, verified, by_class}`.

### 3.3 Studio picker shows the source

- `/api/admin/dataset` gains `community_count` and per-example `source`.
- "+ Add Sky Sample" gets a **Community** source tab: verified findings first, with a `Public finding · #mover` provenance chip.
- Review & Label shows the same chip next to community-derived rows.

### 3.4 Export provenance

Add `label_source` and `thread_id` to CSV/JSON/VOTable/FITS columns so an exported model/dataset is traceable to public findings.

### 3.5 Seeding without lying (no active users yet)

Seeding is already isolated in code, and the wiring must preserve that isolation:

- `seed_demo_examples` writes rows with `source='demo_synthetic'` and random RA/Dec, no `section_id`, no `thread_id` (`backend/ml/studio.py:244-272, 463-491`).
- `clear_demo_examples` deletes **only** `source='demo_synthetic'` (`studio.py:532-548`), so imports and user labels survive.
- Seeded forum threads (`backend/db/seed_benchmarks.sql:350-399`) are curated fixtures authored by the seeded observer handles, with `moderator_verified` flags.

**Rule (hackathon decision): provenance, not purity.** Demo/curated rows **are** counted in the visible community totals so the loop is demonstrable on day one, but they are always badged as demo so the numbers are not deceptive. Every row still carries exactly one source:

| `source` | Who created it | Counted in visible totals? | Landing label |
|---|---|---|---|
| `demo_synthetic` | "Seed Demo (60)" button | **Yes (hackathon demo)** | `Demo data` badge on the block |
| `seed_fixture` | Curated benchmark findings shipped with the app | **Yes (hackathon demo)** | `Demo data` badge |
| `user` | Operator labeling in Studio/Review | Yes (studio labels) | — |
| `community` | Public forum finding imported by the loop | **Yes** | `Public finding` |
| `community_verified` | Moderator-verified public finding | **Yes** (weighted) | `Moderator verified` |

The badge is the honesty mechanism: the loop strip shows a `Demo data` chip whenever `demo_count > 0`, so a viewer sees real numbers with a truthful label. When real users arrive and demo rows are cleared, the badge disappears automatically and the same UI reads as organic growth.

Implementation changes this forces:

1. **`loop-stats` includes demo in totals but reports it separately:** `community_labels = COUNT(*)` (demo included for the live demo), while `demo_count` / `seed_count` are returned alongside so the UI can render the `Demo data` chip. When demo rows exist, the chip is shown; when they are cleared, the same totals read as organic.
2. **Import tags seeded threads explicitly:** seed threads must be inserted with `source='seed_fixture'` (or the importer must skip `author_handle`-owned seed threads). Prefer an explicit `source` column on `discussion_threads` so the rule is data, not a name match. They still count in totals during the demo, but the chip keeps them honest.
3. **Demo seeding is unchanged:** `/api/admin/demo/seed` and `/demo/clear` keep working exactly as today; wiring must not touch `demo_synthetic` rows.
4. **Empty-state copy:** only when `community_labels == 0` **and** `demo_count == 0` does the landing show *"Be the first to publish a finding"*. With demo data seeded it shows the real totals plus the `Demo data` chip.
5. **Optional day-one content:** pre-import the 5 curated benchmark threads as `seed_fixture` at startup, so Studio and the landing have real spectra to show during the demo.

**Acceptance:**
- Seed demo 60 → visible `community_labels` becomes `60`, `demo_count` is `60`, `Demo data` chip renders.
- Import the 5 seeded threads → they land as `seed_fixture`, still counted, chip stays on.
- Publish a new `#mover` thread → import → `community_labels` increments by 1.
- Clear demo → totals drop by `demo_count`, chip disappears, real community numbers remain.
- Export contains `label_source` and `thread_id` for that row.

---

## 4. Landing page integration

### 4.1 Above the fold (hero)

Add a **loop strip** directly under the CTA row (`MissionHero.tsx:52-86`):

```
Find  →  Publish  →  Train  →  Export
```

- Four compact chips with arrows, each clickable (Find→`/explore`, Publish→`?tab=discussions`, Train→`/admin/studio`, Export→`/admin/exports`).
- Live counter on the right: `N public findings · M labels → 1 shared model`.
- Rewrite the third hero paragraph to lead with the loop, not the satellites:

> **Your sky, your findings, our training set.** Spot a mover or an ice dip, publish it with one tag, and it becomes a labeled sample in Spectra's open AI Studio — train a real 102-channel PyTorch classifier, then export it. Nobody's data stays in a silo.

Add a 5th hero stat card (or convert "Target Census"):

> **Community → AI** — `M community labels` · `K models trained` · `Community Product`

### 4.2 Move the loop section up

Move `#community-ai` from position 5 to **position 2**, immediately after `MissionHero` and before `MajorDiscoveriesShowcase` (`MissionLaunchpad.tsx:118-127`).

Rationale: it is the product thesis; discoveries are the evidence.

### 4.3 Rebuild the section around a loop diagram

Replace the current 3 equal columns with a **closed-loop SVG** + proof panel:

- Center: circular flow `Observe → Tag → Label → Train → Predict → Observe`.
- Each node has a one-line plain-English caption and a live count.
- Right panel: a **provenance card** showing one real chain:
  `#mover finding (RA/Dec)` → `class: moving brown dwarf` → `sample in Class Card` → `model v3 .pt` → `predicted on 42 new cutouts`.
  Every hop carries the `Community Product` badge and "human-authored label".

### 4.4 Add the objection-handling trio

Below the diagram, three short panels:

1. **"Why reuse matters"** — most citizen-science labels never leave a spreadsheet. Here they become model weights.
2. **"Who is training it"** — community labels + moderator verification; no private data, no NASA endorsement.
3. **"What you get back"** — downloadable `.pt` weights and CSV/JSON/VOTable/FITS data products you can cite.

### 4.5 CTA hierarchy

| Priority | Label | Target |
|---|---|---|
| Primary | **Try the loop in 60 seconds** | start loop chapter tour |
| Secondary | Browse public findings | `/explore?tab=discussions` |
| Tertiary | Open Spectra AI Studio | `/admin/studio` |

Keep the existing "See the loop in the guided tour" link but make it the primary CTA.

### 4.6 Screenshot / social proof strip

A 3-tile strip using real UI (no mockups): Class Cards canvas, live training accuracy curve, export dialog with `Community Product` header. Caption each with the metric it proves.

---

## 5. Guided walkthrough integration

### 5.1 Restructure chapters

Current: 1 Welcome, 2 Sky Map, 3 Time-Domain, 4 Spectrum, 5 Ice, 6 Forum, 7 AI Studio.

Recommended: keep 7 chapters but **rename Chapter 6 to "Community → AI"** and give it 4 cards (currently 2). This avoids touching the hardcoded `/7` chrome and chapter numbering.

New Chapter 6 cards:

1. **"Publish a finding"** (existing composer card, keep) — coordinates + snapshot auto-attached.
2. **"Your tag is a label"** — `#mover` / `#variable` / `#ice_source` map to model classes; verified findings are weighted higher.
3. **"Watch it become a sample"** — deep-link to `/admin/studio`, Community source tab, highlight the provenance chip. Copy: *"This is the same finding you just published."*
4. **"Train and ship it"** (existing bridge card) — real PyTorch on CPU, `.pt` export, `Community Product`.

### 5.2 Add the promise to Chapter 1

Add a dedicated Welcome card (or promote it to card 1):

> **"Your clicks become training data."** Every tag, verdict, and ice note you publish is reusable as a labeled sample. Spectra is the only sky viewer where exploring makes the model smarter.

This plants the thesis before the tabs.

### 5.3 Add a closing "loop complete" card

After the Export card (`walkthroughSteps.ts:363-374`), add:

> **"You just closed the loop."** You found, published, trained, and exported. Start again with a new field — each pass adds labels the next explorer inherits.

### 5.4 Chapter tour deep link

Support `?tour=loop` (and `?tour=community`) to start the Chapter 6 tour directly, mirroring the existing `?tour=welcome` handler (`App.tsx:106-113`). Use this URL for the landing primary CTA.

### 5.5 Dynamic counts in the tour

Where copy says "community-labeled samples", interpolate the `loop-stats` counters (e.g. *"142 public labels already in the studio"*). Fall back to static copy when the endpoint is unavailable. Do not invent numbers.

---

## 6. Copy bank

**Headlines**
1. *Public findings train the AI.* (keep — already used)
2. *The sky is the dataset. The community is the labeler.*
3. *Explore once. Train forever.*

**Subhead**
> Every mover you tag, spectrum you call, and ice dip you note becomes a labeled sample for Spectra's open 102-channel classifier. Train it on CPU in seconds, download the weights, and hand the next explorer a smarter telescope.

**CTA labels**
- `Try the loop in 60 seconds`
- `Publish a finding`
- `Open AI Studio`
- `Download the community model`

**Microcopy (honesty)**
> Labels are human-authored. Models and data products are labeled `Community Product` — not NASA endorsement. Raw SPHEREx data courtesy NASA/IPAC IRSA.

---

## 7. File-by-file work plan

| File | Change | Owner |
|---|---|---|
| `backend/api/community.py` *(new)* | `GET /api/community/loop-stats` | E2 |
| `backend/admin_ws.py` | `POST /api/admin/community/import`, dataset `community_count` + `source` | E5 |
| `backend/ml/studio.py` | community → `ml_labeled_examples` mapping, dedup, provenance | E5 |
| `backend/api/export.py` | `label_source` / `thread_id` columns | E6 |
| `web-client/src/components/MissionHero.tsx` | loop strip + rewritten paragraph + community stat | E4 |
| `web-client/src/components/MissionLaunchpad.tsx` | move `#community-ai` to position 2; replace with loop diagram + proof panels | E4 |
| `web-client/src/components/CommunityLoopDiagram.tsx` *(new)* | SVG loop + live counters + provenance card | E4 |
| `web-client/src/config/walkthroughSteps.ts` | Welcome card, 4-card Chapter 6, closing card | E4 |
| `web-client/src/components/WalkthroughOverlay.tsx` | chapter label if renamed; keep `/7` | E4 |
| `web-client/src/App.tsx` | `?tour=loop` / `?tour=community` handler | E4 |
| `web-client/src/admin/TrainingDynamics.tsx` | Community source tab in add-sample picker + provenance chip | E4/E5 |
| `docs/` + `README.md` + `hf/README.md` | one-paragraph loop story + screenshot | E4/E6 |

---

## 8. Sequencing

**P0 — Truth (1–2 days)**
- Loop-stats endpoint, community import, dataset `source`, export provenance.
- Verify the end-to-end test in §3.4.

**P1 — Visibility (1–2 days)**
- Hero loop strip + paragraph rewrite.
- Move and rebuild `#community-ai` with loop diagram + live counts.
- New Chapter 1 card and 4-card Chapter 6; `?tour=loop`.

**P2 — Polish (0.5 day)**
- Screenshot strip, copy pass, README/HF update.
- Accessibility: keyboard focus on loop chips, `aria-label`s, reduced-motion for the animated loop.

---

## 9. Acceptance criteria

1. A first-time visitor sees the loop **before scrolling past the hero**.
2. The primary hero CTA starts a loop-focused tour in one click.
3. Every number rendered on the landing page comes from live data; no hardcoded counts. Demo/seed rows are included in the totals for the hackathon demo, and a `Demo data` badge is rendered whenever `demo_count > 0`.
4. The sentence "public findings train the AI" is backed by: publish → import → class card → train → export, demonstrable in under 2 minutes.
5. `npx tsc --noEmit` passes; the landing page still renders with the backend offline (static fallback copy, no broken counters).
6. No new blocking auth, no Supabase keys in the bundle, `Community Product` labels intact.

---

## 10. Metrics

- Loop-section scroll reach (% of sessions).
- CTA click-through: `Try the loop`, `Open AI Studio`, `Browse findings`.
- Tour starts from the loop section vs. generic tour.
- Loop health: findings published, labels imported, models trained, exports downloaded.
- Time-to-first-label after a visitor's first publish.

---

## 11. Risks

| Risk | Mitigation |
|---|---|
| Claim is stronger than the pipeline | Ship P0 first; gate marketing copy on the import path |
| Empty counters on day one | Seed curated findings as `seed_fixture` and demo labels as `demo_synthetic`; show them in a separately-labeled strip, and use "Be the first to publish" instead of `0` |
| Studio abuse (open writes) | Re-enable `ADMIN_TOKEN` gating for mutating studio routes before showcase |
| Imported labels are noisy | Verified-first ordering, moderator weighting, and a `community` vs `community_verified` distinction |
| New chapter breaks `/7` chrome | Keep 7 chapters; rename Chapter 6 instead of inserting |
