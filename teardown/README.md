# Watch teardown

- `watch-teardown.html`: interactive page, works offline.
- `watch-teardown.mp4`: 12 s vertical film, silent.
- `watch-teardown/`: source, built with the [teardown](https://github.com/elvarofficial/teardown) skill (MIT).

Rebuild from this folder, with `SK` set to the skill's folder:

```
node "$SK/sims/build.mjs" ./watch-teardown
node "$SK/sims/capture.mjs" watch-teardown --size 720x1280 --dpr 1.5 --out watch-teardown.mp4
```

The dial art comes from `img/nakhla-rect.jpg`. The movement, case back and buckle are not in the photo and are illustrative. The engraved name is `NAME` in `stage.js`. Fonts: Tajawal and Amiri (SIL OFL).

## All store watches

- `mtm-watches.html`: every watch on mtmstore.net in one offline page: 11 rectangular, 4 round (شمس الوطن in its 6 countries), 1 square, 1 octagonal. The hexagon is a study, not a product, and is marked so on the page.
- `mtm-watches/`: source. One engine (`model.js`) builds every shape from a row in `watches.js`.

Links: `mtm-watches.html?w=sadu-alleil` opens one watch; add `&embed` to hide the picker, for an iframe on a product page. The ids are in `watches.js`.

To add a watch: put its dial in `mtm-watches/dials/<name>.webp`, run `node mtm-watches/pack-dials.mjs`, add a row to `watches.js`, then `node "$SK/sims/build.mjs" ./mtm-watches`. For a film, pass `--config` a JSON file with `{"watch": "<id>"}` to `capture.mjs`.

Dials are retouched from the product photos with the hands removed. Rebuilt parts: the lettering and dial ground of شمس الوطن, the dial ground and markers of وطن المربع, the ground of سلمت للمجد, the numeral ring of المحراب and the minute track of البرونزي; parts of the amber pattern that glare or hands covered are filled in. The movement and case back are illustrative. A name on the back appears only where the product page offers engraving.
