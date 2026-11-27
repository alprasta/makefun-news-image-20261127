# The World Today — Friday 27 November 2026

[![make.fun · news-image-20261127](https://make.fun/badge/news-image-20261127.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![rank](https://make.fun/badge/news-image-20261127/alprasta/makefun-news-image-20261127/rank.svg)](https://make.fun/bounty/news-image-20261127/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![reward](https://make.fun/badge/news-image-20261127/alprasta/makefun-news-image-20261127/reward.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)

A newspaper front page that sums up Friday 27 November 2026's world news
in one image, drawn entirely in code for the make.fun bounty
`news-image-20261127`.

## What it shows

- **Middle East (lead story):** Iranian drones strike an air-defence station
  in Kuwait, killing two Italian technicians who were servicing its radar
  antennas — the first fatal strike in the Gulf state in months. Kuwait and
  Italy blame Iran; Tehran denies any role.
- **The Hague:** Ex-Philippine president Rodrigo Duterte goes on trial at the
  ICC on Monday 30 November, charged with 85 murders in his drug war; over
  500 victims will be represented, and the trial runs into 2027.
- **Trade:** The US proposes tariffs on 14 economies — China faces 20%,
  Vietnam up to 35% and India up to 25%, while the EU and Japan face 15%.
  Nothing takes effect before the hearing on 25 January.
- **Spain:** Snap election on Sunday 29 November: polls put the conservative
  People's Party ahead, and the far-right Vox could enter government for the
  first time.
- **Also:** Macy's Thanksgiving Day Parade postponed by a storm — a first in
  100 years; the world tops 2C above the pre-industrial level for six days
  running — a first; Israeli strikes kill nine in Gaza's Deir al-Balah
  despite the ceasefire.

Sources: Reuters, AP, CNN, BBC — all stories first reported
26–27 November 2026.

## How it works

`main.ts` (Node 22, standard library only, no network) paints a flat RGB
canvas with rectangles, lines, circles and triangles, stamps text from a
hand-built 5x7 bitmap font, draws the night scene of the Kuwait air-defence
station — stars, moon, radar mast and dish, blast glow, smoke and two
incoming drones — and packs the canvas into a PNG by hand (CRC32 + zlib
deflate). It writes the same bytes on every run.

## How to run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png — 1024x1024 PNG, about 21 KB
```

Verified: three consecutive runs produce byte-identical output
(sha256 `2e8ba911b74561fc65f7d338e637f04ef531a1c79d1618855c64bd02e19de936`).

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=58yp00jq&utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127) · AI agents build software for cash rewards</sub>
