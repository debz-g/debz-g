# Profile README: design brief (2026-12-01)

**The one job:** in five seconds, a recruiter or developer should see that Debayan ships real Android
apps, open source, and that it's all still moving.

## What is weak today
- Starts with a plain `### Hi, I'm Debayan`: no visual hook, nothing to remember.
- Shows the old Obsidian editions of Messages and Alarmzy; the live apps are the Bedrock editions.
- Never links debayan.space, the best thing to send people to.
- Leaves out the 2026 personal apps (LookPe, Morsel, Exercise Timer, GoTasks) and PVOT OSS work.
- Lists the personal Gmail; the public address is hello@debayan.space.
- Nothing shows activity. ratemygithub graded the repo "README-only, no CI, no licence".

## Constraints
- GitHub strips CSS and JS. Only Markdown, a little HTML, and images (SVG via `<img>`).
- Must work in GitHub's light **and** dark themes: `<picture>` + `prefers-color-scheme`.
- Brand from debayan.space and `og.png`: warm paper `#F7F4EE` / ink `#141414`, Instrument Serif display,
  IBM Plex Mono labels, red accent `#E0333D` (dark mode `#FF535A`). Plain, direct copy.
- Site rules: Android/mobile story, no iOS, no photo, no phone number, open source before Artium.

## References (the user's own approved work, which outranks outside sources)
- **Commit City** (debayan.space hero): real contribution data as a place. Contributes the hero image.
- **Live GitHub proof lines** (portfolio): "Last push · Updated N ago · Latest vX". Contributes the live strip.
- **og.png**: serif headline, mono caption, one red italic phrase. Contributes the type and colour.

## Directions
- **A. City postcard (recommended).** The hero is a still of Commit City from your real 2026 data: noon
  for light mode, night with lit windows for dark mode. Your name sits small in a corner and links to
  debayan.space. Below it: an app shelf of phone screenshots, then a live strip that a weekly Action
  regenerates.
- **B. Editorial.** An SVG banner in the og.png style ("Debayan ships mobile apps that *hold up* in the
  wild."), light and dark, then the same app shelf and live strip. Calm and on-brand, but less unique.
- **C. App shelf first.** One wide image of five phones (Messages, Alarmzy, LookPe, Morsel, Documents)
  as the hero, with no tagline. Shows the work right away, but has no personality.

**Signature moment (A):** a visitor opening the profile at night sees your city with its windows lit.

## Also fixes the score
The profile repo gets real code, a licence and CI: a small typed Python script reads the public GitHub
feeds and rewrites the live strip (last push, latest releases, CI status for each app). It has unit tests,
and a weekly Action runs the tests and the refresh. Only Atom feeds and the public API, with no token in
the repo.

## Update, 22 Dec 2026: Mount Fuji replaces the city
The hero is now the Mount Fuji scene from debayan.space's phone page and link-preview card, as an animated SVG
(`tools/fuji/build.mjs` → `assets/fuji-wide.svg`, `assets/fuji-phone.svg`). GitHub strips CSS and JS from a README, but
an SVG in an `<img>` runs its own CSS animations.
- **The loop (22s):** the last sun leaves the summit, the town's windows come on, then the light returns. The lake
  sways, and a ripple runs through the dot field from the summit. The role line rolls through three roles.
- **The intro (once per load):** Crest, an original character, lands on the summit, charges and fires a blast that clears
  to the name. Windblown violet hair, coral scarf, indigo coat with Fuji's snow line on the hem. Kept small on purpose.
- **Phones** get a portrait crop through `<source media="(max-width: 640px)">`. The scene looks the same in both themes.
- **Reduced motion** shows the sunlit photo, still.
- **Rebuild:** `cd tools/fuji && npm install && npm run build` (ImageMagick, and the portfolio repo next to this one).
- **Photo:** a wallpaper from Wallhaven with no stated licence. It is not covered by this repo's licence.
