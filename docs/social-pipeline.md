# Social clips: the three-weekly pipeline

Three short vertical clips a week, made from the site's own data, posted
through Buffer, queued three weeks at a time. An eight-week, no-voice,
zero-spend trial from the week of 2 November 2026 (ISO week 2026-W45).
This repository never posts to a network itself (TikTok's own API posts
privately until an account is audited), so the clips go through Buffer's free
plan (three channels, ten queued posts each), which is also why the batch is
three weeks: nine posts per channel, queued on a Sunday when the previous
batch has all gone out.

The earlier hand-made reels and their account sheets live in `docs/social/`
(HTML reels with a record button, the brand guide, a two-week calendar).
This pipeline replaces that cadence with an automatic one; the account
sheets there (`tiktok-account-setup.txt`, `instagram-account-setup.txt`)
still hold the handle, bio text and profile image.

## From 2027-W01: one clip a day

From Monday 4 January 2027 (2027-W01) a week is **seven clips**, one a day at
18:00: brand on Monday, Thursday and Sunday; MOT on Tuesday and Friday;
sellers on Wednesday and Saturday. `social/src/calendar.ts` holds the three
rotation lists (`BRAND_TOPICS`, `MOT_TOPICS`, `SELLERS_TOPICS`, searched for
and frozen; `calendar.test.ts` holds them to the rules in the file's comment:
no topic twice running, no two days with the same look, the phone demo, 404
game and big number spaced out, this-or-that on about half the MOT days). The
weeks before it (2026-W45 to W53) keep their three clips and their lists.

A batch is **one week** now: seven clips fit Buffer's ten-posts-per-channel
free limit, so the Saturday 22:00 UTC job renders the coming week every week,
the Sunday email (`/api/cron/social-clips`) arrives every week, and the
Buffer step creates the 21 posts (seven clips, three channels). The routine
below is the same with "week" for "batch"; its three-week description is the
history of W45 to W53.

**What limits the pace is content, not the calendar.** A topic's subjects (a
model, a town, a statistic) come round again after about a year at one clip a
day; the small lists sooner: `big-number` has 10 statistics (a repeat from
about week 40), the phone demo 6 example cars, colours 2 variants,
registrations 3, theft 5. Adding subjects (a model list, a statistic, a pair
for the guessing game) is the way to give the series more room.

## The routine: until 2026-W53: every third Sunday, about half an hour

Diary: **Sunday 22 November 2026**, then every third Sunday (13 December,
3 January 2027, 24 January, 14 February, 7 March, 28 March, …): the
Sunday before each batch's first Monday. The batches are W45–W47 (queued by
hand on 1 November), W48–W50, W51–W53 (2026 has 53 ISO weeks), then
2027-W01–W03, and every third week after that. The W48–W50 batch was
rendered on a Mac on 22 November, because the scheduled render had been
failing since 6 November (below); from W51 the routine below is the real one.

1. **The Saturday before, 22:00 UTC**, the `Social Clips` workflow renders
   the next three weeks' nine clips and publishes them as a GitHub release
   tagged `social-<first week>` (for example `social-2026-W48`): nine MP4s,
   nine poster PNGs and one `captions.json`. On the other two Saturdays it
   checks the calendar and stops.
2. **Sunday 08:00 UTC** an email arrives (`/api/cron/social-clips`): "the
   next clips", the nine clips grouped by week, each with its poster, a
   download link and its caption in a copyable block. **If the batch's release
   is not there, the email says "the clips did not render"** instead, with the
   link to the failed run and the re-run steps. On the other two Sundays in
   three nothing is sent. The Friday audit always carries the same clips
   section, the Social traffic line, and a "Clip render" line with the result
   of the workflow's latest run (red when it failed).
3. **The Buffer line in the email.** If the Saturday job sent the batch to
   Buffer (see "Sending the batch to Buffer" below) the email says so, in one
   of these ways: *N drafts created* (open Buffer, check them, schedule
   them), *N posts scheduled* or *queued* (open Buffer's queue and look),
   *not used, the BUFFER_API_KEY secret is not set*, or *failed (reason)*.
   Only when it says anything but a clean "scheduled/queued" do steps 4 and 5
   apply (for the posts it lists as failed, or for all of them).
4. Download the nine MP4s from the email's links.
5. In Buffer, for each clip in the email's order: **New → Post**, select all
   three channels, drop in the MP4, paste the caption as it is, and **Add to
   Queue**. The channels' slots are Monday, Wednesday and Friday at 18:00, so
   the clips fall into place in order: brand on Mondays, sellers on
   Wednesdays, MOT on Fridays. Check the day shown before confirming each.
6. Done. The captions end with `freeplatecheck.co.uk` and five hashtags
   (Instagram's limit); the clickable links live in the Instagram and
   Facebook profiles (below). On TikTok the domain is typed, not tapped.

**If the email says the clips did not render** (or a batch Sunday brings no
email at all, which would mean the cron itself is down), open the repository's
Actions tab, run **Social Clips** by hand (*Run workflow*) with `week` set to
the batch's first week (the calendar's batch starts are 2026-W48, W51,
2027-W01, W04, …; `npm run social:plan -- --weeks 12` lists what each week
holds). The release appears in a few minutes; `captions.json` on it has the
captions. The red step in the failed run says what broke.

## Sending the batch to Buffer (optional)

The Saturday job can create the Buffer posts itself, so the Sunday routine
becomes "review a queue" instead of "drag in nine files". It is the last step
of the workflow, after the release is published, and it can never fail the
render: on any Buffer error it writes one clear line to the run, attaches a
`buffer.json` to the release saying what happened (services, files, times and
counts; no channel, post or account ids and no handles, because the release
is public), and the run still passes. With no key it does nothing and says
so. The code is `social/src/buffer.ts` (the logic, tested without Buffer in
`social/src/buffer.test.ts`) and `social/src/cli/buffer.ts` (the command).

What it creates: one post per clip per channel (TikTok, Instagram, Facebook:
27 for a batch), the caption exactly as in `captions.json`, the clip as a
video, at the clip's own 18:00 Europe/London slot (Monday brand, Wednesday
sellers, Friday MOT; British Summer Time handled). Re-running it creates
nothing twice: before it posts, it reads the channel's existing drafts,
scheduled and sent posts and skips any whose text is already there.

### Setup, once

1. In Buffer, **Settings → API**: create an API key. Buffer's free plan allows
   one. Uploads need the `assets:write` and `assets:read` scopes, and keys made
   before 3 December 2026 lack them, so make the key now and tick every scope
   offered (posts, assets, account).
2. In GitHub, **Settings → Secrets and variables → Actions → New repository
   secret**, name `BUFFER_API_KEY`, value the key. Never paste the key into a
   chat, an issue, a file or a commit; this repository is public. (If the
   Buffer account has more than one organization, also add a repository
   *variable* `BUFFER_ORGANIZATION_ID`; with one it is found itself.)
3. That is all. Until the secret exists the step is a quiet skip and the
   email says "not used, the BUFFER_API_KEY secret is not set".

### First test: one week of drafts (about ten minutes)

Do this once before anything is allowed to schedule. The workflow defaults to
**drafts**, which publish nothing.

1. Add the secret as above.
2. **Actions → Social Clips → Run workflow**, `week` = the next batch's first
   week (the next is **2027-W01**: its dates are in the future, which drafts
   and scheduling both want; a week whose slots have passed gets drafts without
   dates, and `schedule` skips those posts), `buffer_mode` = `drafts`.
3. When it finishes, the run's summary has a line "Buffer (drafts): sent: 27
   created…". In Buffer, open the **Drafts** of each channel. For one clip
   check: the video plays and is the right one; the caption is exactly the
   one in the email; the date is the clip's Monday/Wednesday/Friday 18:00
   (if drafts show no date that is expected and listed in the run, set it in
   Buffer); on Instagram it is a Reel, on Facebook a Reel; TikTok shows as a
   normal post with the caption. If the channel is a personal Instagram
   profile or a Facebook group Buffer only offers *reminders*: the run says
   so (the post becomes a reminder to publish by hand in the Buffer app).
4. If something is wrong, tell the assistant what the draft shows; nothing has
   gone out. Delete the drafts in Buffer before re-running with fixes (a
   re-run skips what is there).
5. When one real post has gone out the way you want (schedule it from the
   drafts and watch it publish), switch the default: **Settings → Secrets
   and variables → Actions → Variables → New repository variable**,
   `BUFFER_MODE` = `schedule`. From the next batch Saturday the posts are
   created already scheduled; Buffer's own queue still lets you edit or
   delete any before it goes. `queue` instead asks Buffer to add the posts to
   its queue slots (use it if you would rather Buffer's slots set the time),
   and `off` turns the step off. A manual run can override the variable with
   its `buffer_mode` input.

Locally (no workflow), with the key in your shell (never in a file):

```bash
cd social
npm run buffer -- --week 2027-W01 --dry-run              # prints every post, calls nothing
npm run buffer -- --week 2027-W01 --list-channels        # services and states only, no names
npm run buffer -- --week 2027-W01 --drafts --first 1     # one clip, three drafts
```

`--dry-run` needs no key; it reads `captions.json` from the release (or
`--dir <folder>`) and prints each post's channel, time, caption start and
video URL. `--queue`, `--services tiktok,instagram`, `--notify` (reminders
instead of automatic publishing everywhere) are the other switches.

### The batch already released (2026-W51 to W53)

W51 has gone out; the rest of that release (`social-2026-W51`) can still be
sent, from Wednesday 23 December: W52 Wednesday and Friday, W53 Monday,
Wednesday and Friday (five clips, fifteen posts; the Friday one is Christmas
Day, drop it in Buffer if you would rather not post). `--from` keeps only
clips dated on or after a day, so the posted ones are never sent again.

Dry run first, no key and no Buffer call (this reads the release's
`captions.json` and prints each post):

```bash
cd social
npm run buffer -- --week 2026-W51 --dry-run --from 2026-12-23
```

Then either way, **drafts first**:

- **Locally**, with the key in your shell, not in a file:
  `BUFFER_API_KEY=... npm run buffer -- --week 2026-W51 --drafts --from 2026-12-23`
  (add `--first 1` to make just one clip's three drafts to check).
- **In Actions**: *Run workflow* with `week` = `2026-W51`, `buffer_from` =
  `2026-12-23`, `buffer_mode` = `drafts`. This re-renders the nine clips (same
  clips, the release's assets are replaced with identical files) before the
  Buffer step, so the local command is the quicker one.

After checking the drafts, run again with `--from 2026-12-23` and no
`--drafts` (or `buffer_mode` = `schedule`) to schedule them; the draft
posts already there are not duplicated only if you first delete them in
Buffer or schedule them from there instead (a draft and a scheduled post are
both found by the caption, so the second run says "already there"). Simplest:
schedule the checked drafts in Buffer itself.

### Manual fallback

Everything above is optional. If the key is missing, Buffer errors, or you
would rather do it by hand, the Sunday email falls back to the hand routine
in "The routine" (download the nine MP4s, queue them with the captions in
Buffer's composer). A batch partly sent lists which posts failed and why; make
only those by hand.

### What is confirmed and what is not

Read from Buffer's official reference and guides (developers.buffer.com,
December 2026); **none of it has been run against a real Buffer account**:
the code is tested only with `--dry-run` and a fake Buffer that answers in the
documented shapes.

Confirmed in the docs:
- Endpoint `https://api.buffer.com` (GraphQL), `Authorization: Bearer <key>`;
  the free plan includes one key, 150 requests per 15 minutes, 600 a day;
  each channel can hold ten scheduled posts on the free plan (a batch is nine
  per channel).
- Channels: `account { organizations { id } }`, then
  `channels(input: { organizationId })` with `service` (`tiktok`, `instagram`,
  `facebook`), `type`, `isLocked`, `isDisconnected`.
- `createPost` takes `channelId`, `text`, `schedulingType` (`automatic` or
  `notification`), `mode` (`customScheduled` with `dueAt` in UTC, or
  `addToQueue`), `saveToDraft: true` for drafts, `assets`, and per-network
  `metadata`. Errors come back as `... on MutationError { message }` in a 200
  response (and HTTP 429 for rate limits).
- Instagram needs `metadata.instagram.type` and `shouldShareToFeed`; Facebook
  `metadata.facebook.type`; TikTok needs only a video (caption limit 2,200
  with a video). An Instagram personal profile or a Facebook group accept only
  `notification` scheduling; the code picks that from the channel's `type`.
- **The brief's "video from a public URL" is not how `createPost` works.** A
  video is uploaded to Buffer first (`POST uploads.buffer.com/uploads/url`
  with the public URL, or the bytes by the tus protocol), which returns an
  asset id; the post then attaches `assets: [{ video: { id } }]`. The code
  does the URL upload first and, if Buffer says the site refused it (422,
  502, 504), downloads the clip and uploads the bytes. Uploads need the
  `assets:write` and `assets:read` scopes on the key.

Assumed or unconfirmed (check in the first test):
- **TikTok.** Buffer lists TikTok among the networks the API can post to and
  documents no extra approval, but whether a TikTok post created through the
  API publishes publicly (the reason this pipeline used Buffer's app instead
  of TikTok's API) is not stated. If TikTok drafts or scheduled posts show
  "private" or fail, use `--services instagram,facebook` for the API and keep
  TikTok by hand, or try `--notify` (a reminder you publish from the Buffer
  app). TikTok's content-disclosure labels (promotional content) are not set.
- Whether Buffer accepts a date on a draft: the code sends one, and if Buffer
  refuses, creates the draft without a date and says so in the run.
- Whether Facebook should be a Reel or a normal video post, and whether a
  Reel from a personal-profile Instagram is allowed: both are one word in
  `metadataFor` (`social/src/buffer.ts`).
- That Buffer follows GitHub's redirect from a release URL to the file (the
  byte-upload fallback is there for when it does not).
- Exact free-plan behaviour of the API key scopes (the docs say a key made
  before 3 Dec 2026 needs replacing for uploads).

## One-time setup

**Buffer (free plan).** One account, three channels: TikTok, Instagram and
Facebook Page. Buffer's free plan allows ten scheduled posts per channel, more
than the three a week this needs. Cross-posting is simplest as one Buffer post
with all three channels selected; TikTok's own share options can also
cross-post a published TikTok to Reels.

**TikTok.** Stay on a personal account: a Business account needs company
registration documents, which a sole trader does not have, and it would also
restrict posts to TikTok's commercial music library. On a personal account
the Website field only becomes a tappable link at 1,000 followers (one of the
go/no-go bars), so keep `freeplatecheck.co.uk` in the bio text, where it is
readable and short enough to type. When the follower bar is reached, set the
Website field to the TikTok UTM link below. Handle and bio text:
`docs/social/tiktok-account-setup.txt` (ignore its Business-account line).

**Instagram.** A Professional (Business) account is free and makes the
Website field clickable. Set it to the UTM link below. Handle and bio text:
`docs/social/instagram-account-setup.txt`.

**Facebook Page.** Put the UTM link in the page's Website field and in the
About text.

**Buffer queue slots.** Each channel's Posting Schedule: Monday, Wednesday
and Friday at 18:00 London, every other day off, goal 3. With the slots set,
"Add to Queue" is the whole scheduling step.

**Bio links** (one per platform, so the audit can tell them apart):

```
https://www.freeplatecheck.co.uk/?utm_source=tiktok&utm_medium=social&utm_campaign=bio
https://www.freeplatecheck.co.uk/?utm_source=instagram&utm_medium=social&utm_campaign=bio
https://www.freeplatecheck.co.uk/?utm_source=facebook&utm_medium=social&utm_campaign=bio
```

`captions.json` also carries a per-week link for each platform
(`utm_campaign=<week>`) for anywhere a link can be placed per post. The site
records `utm_source` on page views, and the audit's **Social** line counts
visitors by source and what those sessions went on to do (results views, cars
saved, partner clicks).

## Go / no-go

Eight weeks after the first post (first post Monday 2 November 2026, so the
review falls in the week of 28 December 2026), the trial continues if **two of
three** hold:

| Measure | Bar |
|---|---|
| Total views across the three platforms (platform analytics) | 50,000 |
| UTM-tagged visits in a month (the audit's Social line, summed) | 200 |
| TikTok followers | 1,000 |

Fewer than two: stop the Buffer routine (the Saturday job can keep running
harmlessly, or be disabled in Actions; the Sunday email will then keep
reporting batches, so remove its cron from `vercel.json` too) and keep the renderer for one-off
clips. The review falls inside a batch: the 13 December batch (W51–W53)
runs to Friday 1 January and is already queued, so the decision takes effect
from the 3 January batch (2027-W01): if the answer is no, do not queue it.

## How it works

- `social/` is a Remotion project with its own `package.json` and install
  (outside the Next build). `social/README.md` describes its layout.
- The calendar (`social/src/calendar.ts`) picks each ISO week's three topics
  deterministically and walks each topic's subject list before repeating, so
  nothing repeats for months. `npm run social:plan -- --weeks 12` prints what
  is coming; `npm run social:preview` opens Remotion Studio.
- `.github/workflows/social-clips.yml` runs every Saturday night, asks the
  calendar whether the coming week opens a batch (`npm run batch` in
  `social/`), and if so installs the renderer, renders the nine clips
  (capped at 25 minutes), **checks that the files are in `social/out/current`
  (9 MP4s, 9 posters, `captions.json`)** and publishes the release. Re-running
  it for the same batch replaces the release's assets with identical clips.
  A relative `--out` means "relative to where npm was started"
  (`social/src/outdir.ts`); until 22 November it was resolved inside
  `social/`, so the clips landed in `social/social/out/current` and the
  publish step failed, on 6, 13 and 20 November, unseen.
- `src/lib/social-clips.ts` reads the `social-<first week>` release through
  the public GitHub API (no token) and fails soft to a one-line note if the
  API or the release is unavailable. The Sunday cron
  (`src/app/api/cron/social-clips/route.ts`, 08:00 UTC in `vercel.json`)
  follows the same calendar (`expectedBatch`), so it knows which Sundays
  matter and which release to look for: the clips email when it is there, the
  "did not render" email when it is not. The Friday audit adds the latest
  workflow run's result (`fetchSocialRun`). Both read the release's
  `buffer.json` (`fetchBufferStatus`, `describeBuffer`) for the Buffer line. The Vercel cron needs `CRON_SECRET`
  and the audit's Resend settings, which the other crons already use.
- Rules baked in: never a real registration (the closing card shows a sample
  plate), aggregate figures only, no partner names or offers in any clip or
  caption. `npm run social:check` runs the calendar test that enforces the
  caption rules; `npm test` covers the email section.

## Sound: music, effects and the voice-over

All of it is mixed into the MP4 (Buffer cannot add a TikTok sound), by one
component, `src/audio/ClipAudio.tsx`, which the shared frame renders. Many
people watch muted, so every clip stays fully captioned on screen. Licences and
sources: `social/CREDITS.md`.

- **Music rotates.** Six Mixkit tracks. Each format has its own short list
  (`POOLS` in `src/audio/tracks.ts`: data bars, tables, tool demo,
  this-or-that, seasonal) and the track is a pure function of the clip's
  place in the series: the same week always gets the same track, and no two
  clips in a row (the Friday and the next Monday too) share one. The nine weeks
  already queued (to 2026-W53) keep "Digital Clouds"; the rotation starts at
  2027-W01. `npm test` replays 130 weeks to prove it. To see a week's tracks,
  `npm run social:render -- --week <week> --still-only` prints them in the clip
  list. To add a track: put the file in `public/audio/music/` (24 s,
  about -14 LUFS; the recipe is in `CREDITS.md`), add it to `TRACKS` and the
  right `POOLS`, and record its licence reading in `CREDITS.md`.
- **Effects are light and on the animation's beats.** `src/audio/cues.ts`
  turns each composition's own timing constants (the beat sheet in
  `compositions/shared.tsx`, `TOT`, `DEMO`, `COUNT`, the bar stagger) into
  cue frames: a tick as each row or number arrives, a whoosh as a block moves
  in, a soft hit on the answer, a light close on the closing card. Levels are
  `SFX_GAIN` there; the files come from `npm run sfx` (in `social/`). Retime an
  animation and its sounds follow, because they read the same constants.
- **Voice-over (every format but the 404 game; the Saturday job turns it on
  when the secret is set).** The tool demo, the big-number clip, how-many-left
  and this-or-that have a script each in `social/narration/`; every chart and
  list clip shares `chart-clip.txt` (it reads out the clip's own intro and
  outro lines). The lines are filled from the clip's own
  on-screen text. `--voice` asks
  for it, and it only happens if `SOCIAL_VOICE_API_KEY` is set in the
  environment (a repository secret in Actions, never in a file or a log).
  No key, or any error from the service: the clip is rendered with music and
  effects only, and the log says so. A clip that does have a voice says
  "The voice-over is AI-generated." in its caption, and the music and the
  effects drop well below it while it speaks (the voice sits at about -13 LUFS).
  The default provider is Google Cloud Text-to-Speech, a British female
  Chirp 3: HD voice at a slightly quick rate (`SOCIAL_VOICE_RATE`, 1.08). The
  key is a Google Cloud API key restricted to that one API, in
  `SOCIAL_VOICE_API_KEY`. `npm run social:voices` makes a sample of each
  British female voice in `/tmp/voice-samples`; set `SOCIAL_VOICE_NAME` to
  the one chosen. `SOCIAL_VOICE_PROVIDER=openai` keeps the earlier path
  (`SOCIAL_VOICE_STYLE`, `SOCIAL_VOICE_MODEL`), but that service retires its
  speech models on 6 Jan 2027. Lines are cached in `social/.voice-cache` (ignored by git), so a
  re-render is free and sounds the same. Nothing sends the voice flag from the
  Saturday workflow; turning it on is a decision for the founder (below).
- **Loudness.** Tracks sit at about -14 LUFS and the bed plays at -0.4 dB; a
  rendered clip lands around -15 LUFS with true peaks under -1 dBTP.
  `npm test` checks every track and effect file; to check a render:
  `npm --prefix social run audio:stats -- social/out/<week>/*.mp4`, or
  `SOCIAL_RENDERED_DIR=social/out/<week> npm --prefix social test`.
- **Switches.** `--silent`: no sound at all (as before). `--no-sfx`: music
  only. Leave out `--voice`: no voice. The Saturday workflow renders music and
  effects, no voice.

**Before switching the voice on** (founder's call): create an account with the
text-to-speech provider (this repository does not), put its key in the repo's
Actions secrets as `SOCIAL_VOICE_API_KEY`, add `--voice` to the render step,
and tick the platform's AI label if the scheduler offers one. The provider's
rule: it requires telling listeners the voice is AI, which the caption line
does. TikTok's current guidelines ask for the label on realistic-looking
scenes or people; they do not mention a plain narration, so this is a
judgement, and the platform's own "AI-generated" switch costs nothing to set.
Meta's current Instagram rule is about content that could be mistaken for real
footage, and its API has an `is_ai_generated` field (from 22 Jun 2026), which
Buffer's posting API may not pass on. Terms and labelling pages were read on
27 Dec 2026 and change; read them again before the first voiced post.

## The newer formats (from 2027-W01)

Three formats that look unlike the chart clips, so the feeds are not samey:

- **This or that** (`this-or-that`, Friday): "Which fails its MOT more?" Two
  models, a five-second countdown while viewers guess, then both rates. The
  pairs are `THIS_OR_THAT_PAIRS` in `social/src/pickers/thisOrThat.ts`; the test
  checks every model exists in `mot-pass-rates.json` and each pair is 7+ points apart.
- **Tool in action** (`tool-demo`, Monday): a drawn phone, a sample plate typed
  in, the result building up. Only the site's invented example cars.
- **Big number** (`big-number`, Monday): one stat in giant type for about
  seven seconds (10.7 s clip). The stat list is `BIG_NUMBER_IDS`; each figure is
  computed from `src/data/`.
- **Value number** (`value-number`, Wednesday): the same clip on a valuation
  figure (what a car keeps of its new price after three years, from the
  valuation model). Its list is `VALUE_NUMBER_IDS`.

The rotations for these start at `ROTATION_CUTOVER` (2027-W01) in
`social/src/calendar.ts`; W45 to W53 are already rendered and keep the old
lists, which a test pins. Each composition's length and poster frame are in
`social/src/timing.ts`. `npm run bonus` (in `social/`) renders one clip of each
format outside the calendar, with a `captions.json`, for queueing by hand.

What the rotations promise (held by `calendar.test.ts` over 60 weeks): no topic
follows itself in its slot; a new format is never in two weeks running; no
week has three clips of one look; `tool-demo` is at least eight weeks apart
and `used-price-trend` (its figures stop in early 2025) comes once in twelve
weeks; new formats are about a third of the first twelve weeks. The seasonal
"MOT due" clip runs one week (the first Monday of March and September). The
three lists have different lengths on purpose; change one and run the test.

## Adding a template

1. Add the topic to the right rotation in `social/src/calendar.ts`
   (`BRAND_TOPICS`, `SELLERS_TOPICS` or `MOT_TOPICS`). Its position sets how
   often it comes round.
2. Define its props in `social/src/props.ts`; write a picker in
   `social/src/pickers/` that fills them from `src/data/` and returns the
   title, caption body, hashtags and source. Keep any subject list (models,
   areas) exported so the test can check every entry exists in the data.
3. Write the composition in `social/src/compositions/` using `Clip` from
   `shared.tsx` (hook in the top third, intro line, data area, outro line,
   closing card), register it in `social/src/Root.tsx`, and route the topic
   in `social/src/plan.ts`.
4. Look at it: `npm run gallery` inside `social/` renders a still of every
   variant to `social/out/gallery/`; `npm run social:preview` plays it.
5. `npm run social:check` must pass (rotation, determinism, no plates, no
   partner names), then render a week locally to confirm the timing.
