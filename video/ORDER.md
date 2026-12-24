# Posting order

One mode a day once about ten modes are made: its trailer in the evening (about 5–7 pm Eastern), its Short the
next day around noon, with the trailer set as the Short's related video. The number is the one on the
trailer's title card ("Game mode 04").

Why this order: the modes people play most come first (30-day games, Dec 2026: Blacktop 149, Full GM 85, X-Factor
79, Package Deal 63, Nomination and Mystery 58); a challenge, solo mode or puzzle every few posts so the channel
isn't all 1v1; the group modes last, because they need several people online at once.

| #   | Mode                   | Kind      | Song                                                        |
| --- | ---------------------- | --------- | ----------------------------------------------------------- |
| 01  | Standard               | 1v1       | No Filter                                                   |
| 02  | Mystery                | 1v1       | Anxiety                                                     |
| 03  | Blacktop               | 1v1       | What You Gonna Be (without the synth breaks)                |
| 04  | Full GM                | 1v1       | Til I Hear 'Em Say                                          |
| 05  | Daily Draft            | challenge | Believe                                                     |
| 06  | Deficit                | 1v1       | Go Down Swinging                                            |
| 07  | X-Factor               | 1v1       | Ruthless                                                    |
| 08  | Gauntlet               | solo      | Go                                                          |
| 09  | Nomination             | 1v1       | Statement                                                   |
| 10  | Sunk Cost              | 1v1       | No Turning Back                                             |
| 11  | Bidding War            | 1v1       | Retribution                                                 |
| 12  | Weekly Challenge       | challenge | Believe                                                     |
| 13  | Package Deal           | 1v1       | That's What It Takes                                        |
| 14  | Franchise of the Month | challenge | Believe                                                     |
| 15  | Snake Draft            | 1v1       | Free Me                                                     |
| 16  | Second Price           | 1v1       | Take Me Back                                                |
| 17  | Perfect Team           | puzzle    | Enough                                                      |
| 18  | Playoff Run            | solo      | Go                                                          |
| 19  | Falling Price          | 1v1       | Losing My Mind                                              |
| 20  | One-Man Show           | 1v1       | Locked In                                                   |
| 21  | Mode of the Week       | challenge | Believe                                                     |
| 22  | Higher or Lower        | puzzle    | Enough                                                      |
| 23  | Luxury Tax             | 1v1       | This Is Not a Christmas Song                                |
| 24  | Cinderella             | solo      | Go                                                          |
| 25  | Steal                  | 1v1       | Addict                                                      |
| 26  | Downhill               | 1v1       | Dreaming On                                                 |
| 27  | Power Golf             | puzzle    | Enough                                                      |
| 28  | Give and Take          | 1v1       | Winning                                                     |
| 29  | Survivor               | solo      | Go                                                          |
| 30  | Locker Room            | 1v1       |                                                             |
| 31  | Pick Auction           | 1v1       |                                                             |
| 32  | Rescue Job             | puzzle    | Enough                                                      |
| 33  | Stock Market           | 1v1       | Changing                                                    |
| 34  | Story Mode             | solo      | A Year Ago (the mode isn't built yet: a coming-soon teaser) |
| 35  | The Cut                | group     |                                                             |
| 36  | Sealed List            | group     |                                                             |
| 37  | Read the Room          | group     |                                                             |
| 38  | Tag Team               | group     |                                                             |

Made: 01-16, 18-21, 23, 24, 29 and 33 (trailer and Short each). The 1v1 modes are made from
`templates/auction` (+ `-short`), the solo runs from `templates/run`, Franchise of the Month from
`templates/franchise`; each game folder's `video.js` is made by `tools/make_video.py` / `make_run.py` from a game
played on the engine (`tools/play_mode.ts`, `play_run.ts`, `play_playoff.ts`; Franchise replays a real month's
claims, `play_franchise.ts`), and each song's bars by `tools/fit_song.py`.

Still to find songs for: Steal, Downhill, Give and Take, Locker Room, Pick Auction, one puzzle song, one group song.
Trailers use songs with vocals only.
