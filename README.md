[![make.fun](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f)
[![rank](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/kunala23/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/rank.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f)
[![reward](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/kunala23/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/reward.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f)

# Tiny Robot Coffee Buddy

Entry for the [Tiny Robot Coffee Buddy Art Jam](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f) on make.fun.

A single self-contained program (`main.ts`, zero dependencies) that draws one
square picture of the cutest tiny robot buddy holding a cup of coffee and
writes it to `/output/entry.png` (1024×1024 PNG, well under the 1 MiB cap).

The robot is drawn entirely in code: a mint-green buddy with big expressive
eyes glancing at its coffee, a coral scarf, a waving mitten hand, a coffee-bean
emblem on its belly, and a steaming mug with a latte heart — all on a warm
cozy background with a wooden table, floating hearts, and a "COFFEE BUDDY"
name plate. The PNG encoder is hand-rolled on Node's built-in `zlib`.

## Run

```sh
node main.ts   # requires Node 22.18+ (the grader runs Node 22.23.4)
```

This empties the contents of `/output` (never the directory itself) and writes
`/output/entry.png`.

## License

MIT — see [LICENSE](LICENSE).
