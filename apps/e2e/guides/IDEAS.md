# Guide coverage and ideas

What we have, and a plan for covering every major part of Hive Pal with a
video. **Guides** are full desktop walkthroughs (16:9, no length limit,
chapters). **Shorts** are one task in the mobile pass (9:16, about 60 s), cut
from the same flow where possible. How to write and record them: `README.md` and the `living-guide` skill.

Status of finished guides: ✅ done, published on
[YouTube](https://www.youtube.com/@HivePal) (the ✅ links to the video) ·
🎬 recorded, not uploaded. Notes on ideas: 🟡 needs app or fixture work first ·
🎥 mixes in real footage (see below) · neither = ready to write.

Priority: **P1** is what every new user meets, **P2** is regular seasonal
work, **P3** is power features and the long tail.

## Done

Checked against the channel on 2026-12-28. After uploading a guide, move it here
from the idea tables (or change 🎬 to ✅) and link the video.

### Guides

| File                         | Status                             | Covers                                                                                                                                    |
| ---------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `getting-started.guide.ts`   | [✅](https://youtu.be/VVYVvFwiPXk) | Sign-up, apiary, first hives, hive layout, settings, dashboard tour                                                                       |
| `hives.guide.ts`             | [✅](https://youtu.be/OnMu6LpIyqc) | Creating a hive, alerts, todos, analytics, the box editor in detail, sidebar actions, archiving                                           |
| `seasons.guide.ts`           | [✅](https://youtu.be/fwT9KVhOLmo) | Seasonal inspection and feeding schedules, a winter without inspections, hives following the apiary                                       |
| `bulk-inspections.guide.ts`  | [✅](https://youtu.be/Zvf34TRdmVk) | The inspection sheet in Bulk Add: shared weather, keyboard entry, columns                                                                 |
| `varroa-monitoring.guide.ts` | [✅](https://youtu.be/Y3xYf7Lo-jo) | Mite count, chart, alert, treatment with withdrawal, the apiary's Varroa tab, thresholds                                                  |
| `combine-colonies.guide.ts`  | [✅](https://youtu.be/QQm4pYIKSAY) | Combine wizard: hives, queens, boxes, summary; the archived hive. The wizard has since been redrawn (#379), so check whether to re-record |
| `harvest.guide.ts`           | [✅](https://youtu.be/CgC4Ea0SJXE) | Recording a harvest: frames, weights, split between hives, finalize                                                                       |
| `honey-lots.guide.ts`        | [✅](https://youtu.be/aumVec23CCw) | Harvest traceability, lot numbers, public page and QR code, lot settings                                                                  |

### Shorts

| File                         | Status                             | Covers                                                                              |
| ---------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------- |
| `quick-check.guide.ts`       | [✅](https://youtu.be/sL78wRpEzcU) | Quick check at the hive: tags, note, timeline                                       |
| `mobile-inspection.guide.ts` | 🎬                                 | Full inspection in the mobile wizard: counters, queen, photo and note, review       |
| `varroa-treatment.guide.ts`  | 🎬                                 | Logging a treatment from Add Entry: product, amount, timeline, active ingredients   |
| `brood-timeline.guide.ts`    | [✅](https://youtu.be/n3BsNSfFozQ) | Queen cell timing on the free brood timeline: emergence date, castes compared       |
| `syrup-calculator.guide.ts`  | [✅](https://youtu.be/-MIn10YPMkk) | The free syrup calculator: 2:1 for autumn, 1:1 for spring, how much sugar and water |
| `release-0-21.guide.ts`      | [✅](https://youtu.be/bIDhwM7kpb4) | What’s new in v0.21.0: varroa, seasons, bulk inspections, combining, honey lots     |

## Hives

| Idea                        | Format | P   | Flow                                                                                                              | Notes                                                                                            |
| --------------------------- | ------ | --- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Splitting a colony**      | Guide  | P2  | Split wizard: move frames box by box → where the new queen comes from → reminder → confirm; both hives afterwards | Spring; pairs with combining and the queen cell Short                                            |
| Split in 60 seconds         | Short  | P2  | Same flow, one pass                                                                                               |                                                                                                  |
| Hive status changes         | Short  | P3  | Mark a hive dead, sold, combined; what happens to it in lists                                                     |                                                                                                  |
| QR codes for your hives     | Guide  | P2  | Print QR labels, then scan one with the + button to jump to the hive                                              | 🎥 Film printing, sticking the label on a hive and scanning it; the app part is a recorded guide |
| Scan, inspect, done         | Short  | P2  | Scan a hive's QR code on the phone → quick check                                                                  | 🎥 Phone footage of the scan, then the recorded quick check                                      |
| Hive summary for an AI chat | Short  | P3  | "LLM prompt" dialog: copy a hive's history into ChatGPT/Claude                                                    |                                                                                                  |
| Two colonies become one     | Short  | P3  | The combine wizard in one pass                                                                                    | Cut from `combine-colonies`                                                                      |
| Weigh your hives by hand    | Short  | P3  | Record a weighing on a hive, see it on the weight chart                                                           | No scale hardware needed                                                                         |

## Inspections

| Idea                       | Format | P   | Flow                                                                                                                     | Notes                                                                                                               |
| -------------------------- | ------ | --- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| **Your first inspection**  | Guide  | P1  | Create inspection: weather, observations, scores, notes, photos, box changes; then the detail page and the hive timeline | The core flow; long, use chapters                                                                                   |
| Inspect with your voice    | Guide  | P1  | Audio quick inspection: record, transcript, AI draft, review and save                                                    | 🟡 Fake mic input (`--use-file-for-fake-audio-capture`) plus a transcription worker on preview, or mocked responses |
| Talk, don't type           | Short  | P1  | Same, phone only, the "hands on the frames" pitch                                                                        | 🟡 Same as above                                                                                                    |
| Scheduling inspections     | Guide  | P2  | Schedule one, see it on the calendar and dashboard, reminders in settings, turn it into a real inspection                |                                                                                                                     |
| Batch inspections          | Guide  | P3  | A batch across several hives in one apiary visit; batch list and detail                                                  |                                                                                                                     |
| Reading inspection history | Short  | P2  | Inspection list: filters, recent vs upcoming, open one                                                                   | Needs seeded inspections                                                                                            |
| Ratings or counts?         | Short  | P3  | The apiary's inspection type: subjective ratings or data-driven frame counts, and how the form changes                   |                                                                                                                     |
| Six inspections, one sheet | Short  | P2  | Fill in the Bulk Add inspection sheet from the keyboard                                                                  | Cut from `bulk-inspections`; desktop UI, so check that it reads in 9:16                                             |
| No inspections in winter   | Short  | P2  | Add a winter season with inspections turned off; nothing is overdue until spring                                         | Cut from `seasons`                                                                                                  |

## Actions and treatments

| Idea                        | Format | P   | Flow                                                                                                        | Notes                                                                    |
| --------------------------- | ------ | --- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **Feeding your bees**       | Guide  | P2  | Log a feeding (syrup type, amount), feeding section on the hive, totals in reports; syrup calculator tie-in |                                                                          |
| Log a feeding               | Short  | P2  | + button → feeding → save                                                                                   |                                                                          |
| Your own treatment products | Short  | P3  | Treatment products page: add a product with its active ingredient, then use it in a treatment               | Logging, summary and monitoring are already covered                      |
| Bulk Add                    | Guide  | P2  | Pick a date and hives, build an action / queen entry, the queue, apply                                      | Great for "fed all twelve hives today"; inspections have their own guide |
| Same feeding, every hive    | Short  | P2  | Bulk Add the autumn feeding to all hives at once                                                            |                                                                          |
| Notes, photos and documents | Short  | P3  | Quick add a photo or note; where it shows up (timeline, Files)                                              | 🟡 Photo upload: use a fixture image file                                |
| Count your mites            | Short  | P2  | Mite count → percentage → the chart and the alert                                                           | Cut from `varroa-monitoring`; pairs with the treatment Short             |

## Harvest

| Idea                          | Format | P   | Flow                                               | Notes                                                      |
| ----------------------------- | ------ | --- | -------------------------------------------------- | ---------------------------------------------------------- |
| A QR code for your honey jars | Short  | P2  | Harvest → lot number → public page → QR code       | Cut from `honey-lots`; 🎥 a label on a real jar would help |
| Record a harvest              | Short  | P2  | Frames per hive → total weight → each hive's share | Cut from `harvest`                                         |

## Queens

| Idea                        | Format | P   | Flow                                                                                    | Notes |
| --------------------------- | ------ | --- | --------------------------------------------------------------------------------------- | ----- |
| **Keeping track of queens** | Guide  | P2  | Add a queen (colour by year, mating, traits), assign to a hive, queen history, transfer |       |
| What colour is my queen?    | Short  | P3  | The year colour code, marking a queen in Hive Pal                                       |       |
| Virgin queen to laying      | Short  | P3  | Virgin queen status through mating to laying                                            |       |

## Planning and overview

| Idea                          | Format | P   | Flow                                                                            | Notes                                          |
| ----------------------------- | ------ | --- | ------------------------------------------------------------------------------- | ---------------------------------------------- |
| **Reports**                   | Guide  | P2  | Overview, charts, trends: honey, feeding totals, health scores, hive comparison | Needs a season of seeded data                  |
| Calendar                      | Short  | P2  | What's on the calendar, past work by day, upcoming inspections                  |                                                |
| Todos                         | Short  | P2  | Add a todo to a hive, see it on the hive and the todo list, tick it off         |                                                |
| Equipment planning            | Guide  | P3  | Equipment settings, target multiplier, what to buy before spring                |                                                |
| Several apiaries              | Guide  | P3  | Second apiary, switching, the all-apiaries view, moving a hive                  |                                                |
| Hive Pal in your calendar app | Short  | P3  | Subscribe to the iCal feed from another calendar                                | 🎥 The calendar app side is a screen recording |
| Weather for your apiary       | Short  | P3  | Location pin, forecast on the dashboard and in inspections                      | Weather mock exists (`weather-mock.ts`)        |

## Free tools

These work without an account, so they also make good marketing Shorts.

| Idea                     | Format | P   | Flow                                                          | Notes |
| ------------------------ | ------ | --- | ------------------------------------------------------------- | ----- |
| Swarm management methods | Guide  | P3  | Overview, then artificial swarm, Pagden, Demaree side by side |       |
| One method each          | Shorts | P3  | Artificial swarm / Pagden / Demaree, one Short each           |       |
| Liebefelder method       | Short  | P3  | Estimating colony strength by eye                             |       |
| Varroa management        | Short  | P2  | The varroa tool: monitoring and treatment timing              |       |

## HiveHub (scales and sensors)

| Idea                            | Format | P   | Flow                                                                       | Notes                                                                                                                                                                       |
| ------------------------------- | ------ | --- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **HiveHub: weight and sensors** | Guide  | P3  | Claim a hub, map scales to hives, calibration, dashboard, insights, alerts | 🎥 Footage of the hardware (ask the HiveHub side for it) for claiming and installing; the dashboard part 🟡 needs seeded device data or API mocks, since preview has no hub |
| Reading your hive's weight      | Short  | P3  | Weight curve: nectar flow, robbing, swarm drop                             | 🎥 🟡 Footage of the scale under a hive, plus seeded weight data                                                                                                            |
| Sound and traffic               | Short  | P3  | Audio panel and bee traffic card                                           | 🎥 🟡 Footage of the entrance sensor, plus seeded data                                                                                                                      |

## AI assistants (MCP)

Hive Pal is an MCP server (`/api/mcp`, see `docs/docs/user-guide/mcp.md`):
Claude and other MCP clients can read apiaries, hives, inspections, due
inspections and todos, and, with write access, record inspections, feedings,
todos and queen updates. It is the landing page's "bring your own assistant"
feature, so it gets a guide early.

The chat itself happens in Claude, which a guide cannot record, so these are
🎥: a screen recording of Claude, with the Hive Pal parts recorded as a
guide. The guide can play the MCP client itself: register an OAuth client,
open the authorize URL and record the sign-in and consent pages, then call
the MCP tools with the token so the "after" state in the app is real.

| Idea                           | Format | P   | Flow                                                                                                                                                                                                                                                             | Notes                                                                |
| ------------------------------ | ------ | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| **Connect Claude to Hive Pal** | Guide  | P1  | Claude: Settings → Connectors → add `/api/mcp` → Hive Pal sign-in and consent (what it can read and write) → "which hives haven't been inspected in three weeks?" → "log two litres of 1:1 syrup on Hive 2" → the feeding on Hive 2's timeline, sugar calculated | 🎥 Claude screen recording; consent page and app parts as a guide    |
| Ask Claude about your hives    | Short  | P1  | One question, one answer: which hives are due, what was the last inspection of Hive 1                                                                                                                                                                            | 🎥 Phone recording of the Claude app                                 |
| Log a feeding by chatting      | Short  | P2  | "Fed Hive 2 two litres of syrup" → Claude confirms before writing → it shows up in Hive Pal                                                                                                                                                                      | 🎥 Claude, then the recorded hive timeline                           |
| What can the assistant do?     | Short  | P2  | The consent page explained: read always, write only when asked, never delete, viewer roles stay read-only                                                                                                                                                        | Consent page is recordable as a guide; the trust angle for the pitch |
| Hive Pal in Claude Code        | Short  | P3  | `claude mcp add --transport http hivepal …/api/mcp`, `/mcp` to sign in, a question in the terminal                                                                                                                                                               | 🎥 Terminal recording; for the self-hosting / developer crowd        |

## AI and sharing

| Idea                | Format | P   | Flow                                                      | Notes                                                      |
| ------------------- | ------ | --- | --------------------------------------------------------- | ---------------------------------------------------------- |
| Ask the assistant   | Guide  | P3  | Assistant chat about a hive; the advisory disclaimer      | 🟡 Needs the LLM available on preview, or a recorded reply |
| Share your season   | Short  | P3  | Share dialog: preview image, link, revoke                 |                                                            |
| Beekeeping together | Guide  | P3  | Invite someone to an apiary, join page, what they can see | 🟡 Needs a second user in the same run                     |

## Self-hosting

| Idea                   | Format | P   | Flow                                                                                              | Notes                                                                                               |
| ---------------------- | ------ | --- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Host Hive Pal yourself | Guide  | P2  | Docker Compose file, the required variables, `docker compose up`, first sign-in, where backups go | 🎥 Terminal recording, then the sign-up as a guide; follow `docs/docs/self-hosting/docker-setup.md` |

## Account and data

| Idea                   | Format | P   | Flow                                                         | Notes                                                                   |
| ---------------------- | ------ | --- | ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Your data is yours     | Short  | P2  | Data transfer: export ZIP, import, recent jobs               | Good for the open-source pitch                                          |
| Sign in with a passkey | Short  | P3  | Add a passkey in settings, sign in with it                   | 🟡 Virtual authenticator (CDP `WebAuthn`)                               |
| Install on your phone  | Short  | P2  | Add Hive Pal to the home screen (PWA), offline at the apiary | 🎥 Install prompt is not in headless Chromium: a phone screen recording |
| Feedback and releases  | Short  | P3  | Sending feedback, release notes page                         |                                                                         |

## Real footage

Some videos are about things that happen away from the screen: a QR label on
a hive, a scale under it, a phone at the apiary. For those, film the real
part and keep the app part a recorded guide, so it still runs as a test and
re-records when the UI changes.

For now the two are cut together by hand (Kdenlive): record the guide, then
drop the clips in at the chapter breaks. Film in the video's format
(landscape 1080p for guides, portrait for Shorts) and leave room for a line
of voiceover over each clip. If this becomes common, a `g.footage(file, {
voiceover })` cue could splice clips into the video and narrate them like any
other cue, so the cut is reproducible too.

Footage to collect:

- QR labels: printing, sticking one on a hive, scanning it with a phone.
- HiveHub: the hub and scales being set up and sitting under hives (ask for this).
- At the apiary: opening a hive, phone in hand, for the inspection and quick-check intros.
- Installing Hive Pal on a phone (screen recording).
- Claude (web, phone app, Claude Code) connected to a demo account: adding the
  connector and a few questions and requests, for the MCP videos. Use a demo
  account with seeded data, never a real one.

## Suggested order

1. Upload the two finished Shorts: **Inspecting on your phone** and **Log a
   varroa treatment**.
1. **Your first inspection** (guide): the core loop after getting started, and
   the biggest gap.
1. **Connect Claude to Hive Pal** (guide) and **Ask Claude about your hives**
   (short): the feature that sets Hive Pal apart.
1. Before spring: **Splitting a colony** (guide and short), **Keeping track of
   queens**, and the swarm management Shorts.
1. Extend `seedDemo` with a season of history, then record **Reports**,
   **Calendar** and **Reading inspection history** on top of it.
1. **Feeding your bees** and **Bulk Add**: before autumn feeding.
1. The 🟡 ones, once their fixture work is done: voice inspections first,
   since that is the landing page's headline feature.

## Videos in the docs

After uploading a guide, embed it on the matching page in `docs/docs/` with
`<YouTube id="…" title="…" />` (add `short` for a Short). All uploaded videos
are embedded except the release one.
