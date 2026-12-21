# Brain-Training App — Build Brief for Kimi Code

## Who Tyler is and why he is building this

Tyler Fugett plays the Impulse brain-training app and lumosity every day and wants his own version, because Impulse has ads and could use more games. His vision, in his own words: the app is free and open source so people can get smarter for free — no ads, no paying to make them stop, no in-app purchases. This is the real app, built from the ground up. . Tyler is the domain expert on what makes these games fun: he plays them daily and knows the feel, so ask him when a mechanic is unclear instead of inventing rules.

## What to build

A web-first progressive web app: React + Vite + TypeScript. It must be playable on his phone. Scores stay on the device — no accounts, no backend, no server fees, no scaling costs. Build the app shell first (catalog, categories, difficulty ratings, daily workout, profile), plus his favorite games first, then add more games over time. Game types and mechanics are fair game, but names, art, wording, sounds, and layout must be original — nothing copied from Impulse's assets, names, or artwork.

## Launch lineup — the games Tyler actually plays

These come from seven gameplay videos he recorded himself (December 16, 2026) and his Impulse screenshot. Build order: the three attention games first, then memory and math, then the rest over time.

Attention and speed — his most-played games, build these first: fast either-or classification (the leaf-game shape: a 60-second round, about one judgment per second, two big buttons, a streak that builds a multiplier — re-theme it completely; one working version is fish-themed, blue fish means judge the direction it faces, yellow fish means judge the direction it swims, tap Facing or Swimming); train switching (route moving trains to the right station by setting switches ahead of time, 2-minute rounds, difficulty ramps as more trains spawn and the pace quickens); arrows direction (a 60-second round: a white arrow means swipe the way it points, a yellow arrow means swipe the opposite way).

Memory: hidden-object recall (remember where the gold is hidden), secret-code recall, matching pairs, shopping-list recall, phone-number recall.

Mental math: missing-operator, tricky percentages, basic math, expression results.

Problem solving: spy anagrams, odd one out, sort the trash, tricky patterns.

Language: words ninja, idioms builder.

Relaxing puzzles: candy sorting, Sudoku, word search, Tower of Hanoi, connect the dots, sliding puzzle, one-line drawing.

## Session shape — what his videos show

Rounds are 1 to 2 minutes long. A daily workout is three games, about five minutes total. Difficulty ramps inside the round (more items, faster spawns, higher stakes late in the round), not as a wall between levels. Feedback is instant and visual: correct answers flash green, checkmarks pop, tallies tick up, and the end of a round brings a count-up, a new-best banner, or a badge. There are no lives to lose and no fail screens — the worst thing that happens is a streak dropping. The competition is beating your own past numbers (best scores, longest streaks, per-skill scores), not a leaderboard against other players.

## Scoring — a from-scratch draft, NOT locked in

Tyler watched the videos' scoring and said it doesn't make sense to him and isn't good — the math doesn't add up on screen, there are mystery bonuses nobody explains, and wrong answers take points away. This system was designed from scratch to fix all three problems. Universal formula for timed games: round score = (correct x 100) + (quick x 50) + (streak bonuses x 250). A correct answer is always worth 100 points. A quick answer is worth an extra 50. A streak bonus of 250 is paid every time the player reaches 5 correct answers in a row, then again at 10, 15, 20, and so on. A wrong or missed answer scores 0, resets the streak, and costs nothing else — a score never goes backwards during a round. There are no hidden bonuses: the results screen shows every line (correct count and multiplication, quick count and multiplication, streak bonus count and multiplication), the total, accuracy, longest streak, the round rating, and the personal best with a clear beat-or-miss line.

Worked examples, all verified to add up: leaf game, 60-second round, 55 correct out of 62, 40 of them quick, longest streak 21 — 5,500 + 2,000 + 1,000 = 8,500. Arrows game, 60-second round, 54 correct out of 58, 30 quick, longest streak 18 — 5,400 + 1,500 + 750 = 7,650. Train game, 2-minute round, 27 correct out of 29, 19 planned ahead, longest streak 15 — 2,700 + 950 + 750 = 4,400.

Puzzle games (Sudoku, Tower of Hanoi, word search, and the rest of the relaxing set) score by level instead: each completed level is worth 1,000 points, and finishing a level under its par time adds a 500-point time bonus.

Skill scores and the headline number: each round produces a rating from 0 to 100 — rating = 0.7 x accuracy percent + 0.3 x quick percent, where accuracy is correct divided by attempted and quick is quick answers divided by correct answers. Each skill score runs from 0 to 1,000 and is the average of the last 10 round ratings in that skill, times 10. The headline number is the average of the skill scores. The formula is printed on the profile screen, and every input to it is visible on the results screens that feed it.

Daily workout, streaks, and personal bests: a daily workout is three games, about five minutes. The workout score is the sum of the day's three round totals, shown as one line per game so the total can be checked. A personal best is kept per game and shown next to every new total. A streak counts consecutive days with a completed workout, and one shield is earned per 7-day streak, up to a maximum of three held at once, with each shield forgiving one missed day.

Open decisions — ask Tyler, do not guess: the quick thresholds (0.8 seconds for the leaf game and the inner-half timing window for arrows are starting defaults, tune them by playing, not by guessing); the streak bonus size (250 per 5-in-a-row is the draft — 500 would make streaks matter more, 100 would make them a footnote); the puzzle time bonus (500 per level under par time is the draft, or drop it entirely and score puzzles on levels alone); whether the headline number should exist at all, or whether per-skill scores are enough on their own. Note: the prototype scores the old way (80 points plus 10 per streak step). The real app uses this draft system.

## Costs

Apple Developer Program is $99 per year and Google Play is $25 once — but only if and when the app ships as a native app. As a web-first PWA, store fees are $0. There are no server fees or scaling costs, since scores stay on the device with no accounts and no backend.

## App stores — later, not now

Do not build native apps now. Later, the packaging step is a Tauri wrapper: the games stay React, and Rust is packaging, not a rewrite. Pinned versions are Tauri 2.13.1 and Rust 1.92 or newer. Build Android first on Tyler's Windows PC, and build iOS through GitHub Actions macOS runners, since he has no Mac. A full Rust rewrite (Dioxus) is NOT the move — Dioxus mobile is beta with known iOS App Store deployment issues. No Rust for mobile or web, and Rust for PC only if people ask for it later. In-app purchases do exist as an official Tauri plugin if ever needed, but the vision is free with no in-app purchases right now.

## Hard rules

Keep rounds short, feedback instant, and scores explainable. If a number appears on screen, the player must be able to reconstruct it from what they just saw happen. Nothing copied from Impulse: no Impulse names, art, sounds, or layout. Game types and mechanics are fine; the presentation must be original. No ads, no paywall, no leaderboard, no accounts, no backend.