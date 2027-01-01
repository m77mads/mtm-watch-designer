---
name: verify
description: Check the Maalik site locally before calling work finished. Use when the user types /verify, says "شغل /verify" or "ورني شنو جربت", and after any change to index.html, designer.html, nakhla-naqa.html, maalik.js, img/, teardown/, taos/ or shoot/. Runs the main customer journey and edge cases in a real browser, fixes failures within scope, reruns, and reports evidence and what was not tested.
---

# Verify

The site is static pages with no build step. The main journey is: pick a design in the studio (`index.html`), then book through a WhatsApp message that carries that design. `designer.html` and `nakhla-naqa.html` end in WhatsApp messages too.

## Never touch anything live

- Loading a page normally sends real events to the live Meta pixel in `maalik.js`, which ads are optimised on. Open the pages only through the script below, or in a browser with every outside address blocked the same way.
- Do not open the published site to test, send a WhatsApp message, submit to Shopify, or call the Meta API.
- Do not deploy. GitHub Pages serves this repository, so do not merge or push to `main` as part of verifying.

## Steps

1. Read `git status` and the diff against `main`, so you know what changed and which journeys it can affect.
2. Run the checks, about 30 seconds in all. Exit code 0 is passed, 1 is a failed check, 2 is a broken run.

   ```
   node .claude/skills/verify/scripts/verify.cjs
   ```

   It needs Node and Playwright with Chromium. If they are missing, say the checks did not run; do not replace them with reading the code. `--only studio,designer` runs some suites (`static`, `pages`, `studio`, `designer`, `nakhla`, `teardown`, `taos`, `shoot`), and `--out DIR` chooses where images go.
3. Look at the screenshots of the pages you changed, desktop and phone, and at the saved design images. The script cannot see ugly or overlapping layout.
4. If the change adds behaviour the script does not cover, add a check for it. Confirm the new check fails without the change.
5. For each failure, find the cause first.
   - A bug in the site that belongs to the task: fix the site with the smallest change.
   - The site changed on purpose: update the check, and say so in the report.
   - Prices, delivery promises, policy wording, or anything outside the task: do not change it. Report it.
   - Never delete or loosen a check to make it pass.
6. Rerun everything after the last edit, not only the check that failed.

## Report

Answer in the user's language, short, in this order:

1. The result: how many passed and failed on the final run.
2. What was tried, in plain words, with evidence: counts, the message text, the screenshot that matters.
3. What failed first and how it was fixed, with file and line.
4. What was not tested. Always include the ones that apply:
   - WhatsApp itself: the message and number are checked, delivery is not.
   - Meta receiving the events: the page queues them, but nothing is sent.
   - The real fonts: Google Fonts is blocked, so screenshots use a fallback font.
   - Safari, Instagram's in-app browser and real phones: only Chromium runs here.
   - The published site, which may differ from these files.
   - The taos server (accounts, rooms): this script covers guest play only. After a change in `taos/server/` or `taos/public/net.js`, also run `npm test` in `taos/`, and say so if it was not run.
   - Whether `teardown/watch-teardown.html` and the film match their source: they are not rebuilt.

Do not say the work is finished if the last run failed or did not run.
