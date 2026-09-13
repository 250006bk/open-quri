---
name: update-showcase
description: Use when announcing a released feature to learning-app learners in the app — the update banner that slides up on launch and the step-by-step showcase dialog it opens. Covers adding, editing, or removing an announcement and its screenshots.
paths:
  - "apps/learning-app/src/features/changelog/content.ts"
  - "apps/learning-app/src/features/changelog/**/*Showcase*"
  - "apps/learning-app/src/features/changelog/**/*showcase*"
  - "apps/learning-app/public/showcase/**"
---

# Update Showcase

Announce a release inside the app, instead of waiting for learners to visit the changelog
page. A banner slides up at the bottom of the sidebar on launch; tapping it opens a
dialog that starts on a screenshot of the update and can walk through further steps.

An announcement is an optional `showcase` field on a changelog entry, so the content lives
in `apps/learning-app/src/features/changelog/content.ts` next to the rest of the changelog.
Entries without a `showcase` only appear on the changelog page. Write the entry itself by
the `changelog` skill; this skill covers the announcement on top of it.

Reserve it for updates worth interrupting learners for. Every announcement spends attention
that the next one no longer has.

## Steps

1. Add the changelog entry at the top of `changelogEntries`, dated today.
2. Capture one screenshot per step — the first one shows what the update is. Take them from
   the app in MSW mock mode (`pnpm dev` with `VITE_API_BASE_URL` empty), so no real learner
   data can reach the picture, and drive it with Playwright rather than by hand: the states
   worth showing (a control that only appears on hover, a form mid-edit) are hard to reach
   reproducibly, and the ring in step 3 needs the target's box anyway.

   ```js
   const ctx = await browser.newContext({
     viewport: { width: 1280, height: 800 },
     deviceScaleFactor: 2,
   })
   const page = await ctx.newPage()
   await page.goto('http://localhost:5173/')
   // …reach the state this step is about, then hover so the control appears
   await ring(page, page.getByRole('button', { name: 'メッセージを編集' }))
   await page.screenshot({ path: 'step-01.png', clip })
   ```

   `clip` is the part of the screen the step is about. A full-window screenshot is unreadable
   at the size it renders (about 550px wide on a laptop).

3. Ring the control the step is about in the accent colour. At that display size a 24px
   control is impossible to find without it. Draw the ring as an overlay just before the
   screenshot — never in the app itself:

   ```js
   async function ring(page, locator, pad = 6) {
     const box = await locator.boundingBox()
     await page.evaluate(
       ({ box, pad }) => {
         const el = document.createElement('div')
         Object.assign(el.style, {
           position: 'fixed',
           left: `${box.x - pad}px`,
           top: `${box.y - pad}px`,
           width: `${box.width + pad * 2}px`,
           height: `${box.height + pad * 2}px`,
           border: '2.5px solid #2563eb',
           borderRadius: '10px',
           boxShadow: '0 0 0 6px rgba(37, 99, 235, 0.14)',
           pointerEvents: 'none',
           zIndex: '9999',
         })
         document.body.appendChild(el)
       },
       { box, pad }
     )
   }
   ```

4. Convert each screenshot to WebP, 16:10, 1280×800, into
   `apps/learning-app/public/showcase/`. The frame in the dialog is exactly 16:10, so a
   16:10 picture is shown whole; any other shape is cropped by `object-fit: cover`. `crop`
   takes the widest 16:10 area, so crop the region you want first:

   ```bash
   ffmpeg -y -i step-01.png -vf "crop=iw:iw*10/16,scale=1280:800" -quality 82 \
     apps/learning-app/public/showcase/<name>.webp
   ```

   Verify the result rather than trusting the command:

   ```bash
   ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 \
     apps/learning-app/public/showcase/<name>.webp
   ```

5. Add `showcase` to that entry, using the template below. Write both `ja` and `en` for
   every text field.
6. Check it appears: start learning-app and open it in a private window. Which announcements have
   been seen is stored per browser under `quri-update-showcase-seen`, so a browser that already
   saw the banner stays silent. To retry in the same window, run in the devtools console:
   `localStorage.removeItem('quri-update-showcase-seen'); location.reload()`
7. Open `Components/changelog/UpdateShowcaseDialog` in Storybook and look at the step pages
   to confirm no description is cut off.

## Template

```ts
showcase: {
  id: 'colab-2026-06-18',
  steps: [
    {
      image: '/showcase/<name>.webp',
      title: { ja: '教材を開く', en: 'Open the material' },
      description: { ja: '…', en: '…' },
    },
  ],
},
```

## Text limits

Measured limits; the numbers live in
`apps/learning-app/src/features/changelog/showcaseTextLimits.ts`.

| Field | Japanese | English |
|---|---|---|
| `steps[].title` | 22 | 38 |
| `steps[].description` | 40 | 80 |

Going over is caught twice: a dev build prints a `[update-showcase]` console warning for every
field that goes over, and `showcaseTextLimits.test.ts` runs the same check over every
announcement in `content.ts`, so an over-long text fails the test suite even if nobody had
devtools open. Read the failure message — it names the step, the field, and the limit.

The title fits one line on a wide screen and may take two on a phone; the description gets two
lines on a 375×667 phone, the smallest screen the app supports. The card reserves that much room
on every page, so the picture never changes size from page to page.

## Rules

- **Put the `showcase` on an entry whose `date` is today.** The banner appears only while
  today is within `SHOWCASE_WINDOW_DAYS` (14) of that `date`. Attaching one to an entry
  written weeks ago announces it to nobody, and production stays silent about it. A dev build
  warns in the console for every announcement already past its window, wherever it sits in
  `content.ts`. To announce something shipped earlier, write a new entry dated today.
- **Give every announcement a fresh `id`.** It is the key under which "already seen" is
  stored, so reusing an old one hides the new announcement from everyone who saw the old one.
- Unread announcements are shown **one per launch, newest first**. Someone who never opened the
  previous one still gets it on a later launch, as long as that one is still inside its own
  window. Two announcements sharing one `date` are both shown, in the order they appear in
  `content.ts`.
- **Check what the screenshot contains before committing it.** No learner names or e-mail
  addresses, no unreleased screens, no real course data you would not publish. This repository
  is the source of truth for the open-source version, and an image stays in git history even
  after the file is deleted.
- **Never reuse an existing file name for a different image.** Files under `public/` are served
  without a content hash, so a replaced image can keep serving the old bytes from the CDN cache.
- **Keep each image under 300 KB.** They sit in git history forever, and the changelog page
  replays old announcements, so they cannot be deleted later. If `public/showcase/` grows past
  a few MB, move the images to S3 and reference them by URL instead of carrying them in the repo.
- **The first step's title names what a learner can now do** — the shortest summary of the
  release that still says *what*, phrased as something that became possible or was added
  (「〜できるようになりました」 / 「〜が追加されました」). There is no cover page, so this title
  and its screenshot are the whole announcement for anyone who reads no further. Never drop
  the object to fit the limit — 「編集できるようになりました」 tells nobody what became
  editable. If the sentence will not fit, shorten the wording, and if it still will not fit,
  re-measure the layout and change the limit rather than the meaning. Later steps explain how
  to use it, and only when that needs explaining.
- A step description that goes over its limit is truncated with an ellipsis (`line-clamp-2`),
  because without the limit the picture band shrinks until the text overlaps the paging row.
  One step is enough when that is the whole story.
- The picture carries no alternative text, so the description has to stand on its own for
  anyone using a screen reader.
- Leave the showcase stories alone. They carry their own fixtures and an embedded placeholder
  image, so they never depend on `public/showcase/`.

## Checklist

- [ ] The `showcase` sits on an entry dated today, not on an older entry
- [ ] No other entry with a `showcase` carries the same `date`
- [ ] The `id` is new — `grep -r "id: '" apps/learning-app/src/features/changelog/content.ts`
- [ ] Every `image` path resolves under `public/showcase/`, under a file name never used before
- [ ] Every image is 16:10, 1280×800, and under 300 KB — checked with `ffprobe` and `ls`
- [ ] The screenshots show no learner data and no unreleased screens
- [ ] Every text field has both `ja` and `en`
- [ ] `pnpm test src/features/changelog/showcaseTextLimits.test.ts` passes — every field is
      inside **Text limits** (the dev console shows the same warnings while you write)
- [ ] No step description is truncated in Storybook
- [ ] Verified in a private window, not in a browser that already dismissed a banner
