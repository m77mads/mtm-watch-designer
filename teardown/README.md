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
