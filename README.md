# The world in one day — 3 December 2026

[![make.fun](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/cocolats18-svg/news-image-20261203-entry/rank.svg)](https://make.fun/bounty/news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/cocolats18-svg/news-image-20261203-entry/reward.svg)](https://make.fun/bounty/news-image-20261203)

A newspaper-style front page summing up the world news of Thursday 3 December 2026 in a single drawn image: Kim Jong Un's first state visit to China since 1982, the Senate sending the Epstein files bill to Trump, Russian strikes on Kyiv as Zelensky offers a ceasefire, the migrant boat tragedy off Mauritania, Warren Buffett's death at 96 — plus an "ALSO TODAY" strip of the day's other headlines.

`main.ts` (Node 22, standard library only) draws the whole page itself — its own stroke font, its own vector illustrations and its own PNG writer — and writes `entry.png` deterministically: two runs produce byte-identical output.

Run it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Referral: https://make.fun/r/8z4pvdk9
