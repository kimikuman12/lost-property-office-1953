# Mrs. Abernathy's Lost-Property Office, Platform 9, 1953

[![make.fun bounty](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/kimikuman12/lost-property-office-1953/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/kimikuman12/lost-property-office-1953/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

A spot-the-difference game with a story in every pair of pictures. Each scene is
one corner of a 1953 railway station painted twice: at **8:59**, just before the
express leaves, and at **9:01**, just after. In those two minutes suitcases are
claimed, a cat falls asleep in a hatbox, the departure board flips to DEPARTED,
a pigeon lands on the luggage trolley, and a child's red mitten appears on the
counter. You are the new junior clerk; enter every change in the ledger before
Mrs. Abernathy rings the bell.

## What's inside

- **100 scenes** across **7 departments** — Lost-Property Office (Platform 9),
  Parcels & Left Luggage, Refreshment Room, Booking Hall & Tickets, Goods Shed
  & Crates, Signal Box & Lamps, Waiting Room & News Stand — each with its own
  palette, attendant and shelves of lost things.
- **6 modes** that change the rules, not just the label: Two Minutes (classic),
  The Express (90 seconds), Ledger Audit (no hints, double marks), Night Train
  (lamplight only), Platform Rush (streak multipliers, costly errors), and
  Sunday Slow (no clock, five hints).
- **12 ranks** from Ticket Stub to Stationmistress Supreme, earned from stars.
- **5–12 differences per scene**, every one a small story event: the clock hands
  jump, the umbrella opens dripping, the teapot starts to steam, the great bunch
  of keys changes hands, the signal lantern turns green…
- Hints, a timer, scoring with wrong-click penalties, found-counter pips,
  keyboard play with a brass reticle (arrow keys + Enter, H for a hint), and
  progress saved in `localStorage`.

Everything is painted procedurally on one canvas — no images, no fonts, no
network. The same painters draw both minutes; a difference is simply a prop
whose state changed while the express was leaving.

## Play

Serve the `game/` folder with any static HTTP server and open `index.html`:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

Deep links for screenshots: `?shot=play&scene=0&found=4`, `?shot=menu`,
`?shot=ledger`, `?shot=done`.

## Handing in

`main.ts` copies `game/` and `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR` locally) and writes `dossier.json` with the vendored
make.fun library in `vendor/`. It never writes beside itself, so it runs from a
read-only repository.

Screenshots in `screenshots/` are rendered by `tools/shots.py`, which executes
the same painting design (room shell, attendant, props) with PIL.

## License

MIT — see `LICENSE`.
