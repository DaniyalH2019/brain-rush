# Brain Rush

A browser-based version of the Python Brain Rush game with Number Guess, Reaction Game, Questions Game, and Fast & Accurate (circle reaction / sequence memory).

## Run locally
Open `index.html` in a browser.

## Publish with GitHub Pages
1. Create a public GitHub repository (for example, `brain-rush`).
2. Add `index.html`, `style.css`, and `script.js` to the repository root.
3. Commit and push the files.
4. In GitHub: **Settings → Pages**.
5. Under Build and deployment, choose **Deploy from a branch**, select `main` and `/(root)`, then Save.
6. Your site will be available at `https://YOUR-USERNAME.github.io/brain-rush/`.

## Notes
- Questions Game (Demo): Easy 4 questions / 10 seconds each, Normal 6 questions / 10 seconds each, Hard 10 questions / 8 seconds each. Each correct answer earns 10 points; questions do not repeat within a round.
- Questions Game uses accelerating timer beeps and separate timeout / victory sounds, without background music during the round.
- Reaction Game keeps its answer field focused between questions to reduce mobile keyboard interruptions.
- This is a JavaScript browser implementation for GitHub Pages; it does not run or connect to the Python program.
- Statistics are saved in the current browser using localStorage.
- Reaction Game number ranges: Easy 1–10, Normal 1–35, Hard 1–75.
- Reaction Game timer: Easy 5 seconds, Normal 3 seconds, Hard 3 seconds per question.
- Reaction answer tolerance: Easy ±5, Normal ±3, Hard ±2.
- Division questions are generated with whole-number answers.

- Synthesized menu and gameplay background music, with correct, incorrect, countdown, game-start, and round-end sound effects. Sound can be toggled in the header. Audio starts after the first user interaction because browsers restrict autoplay.


## Player profile and shop
- The player enters a display name after the intro loader; the name is saved in browser localStorage.
- New players start with $100. A correct Number Guess round awards $50, and each correct Reaction Game or Quiz answer awards $50.
- The shop offers six complementary color themes ($2,000), including Pistachio & Olive with a near-black background; name changes ($500), three original synthesized music tracks ($1,500 each), and four animal companions ($5,000).
- Player money, name, theme, selected animal, and purchased/selected tracks are saved in localStorage on the current browser.
- Shop purchases and progress are local to the browser and are not shared between devices or browsers.

- Redeem code `Brain_Rush` awards $5,000 once per browser profile; `Daniyal_Ha` awards $1,000,000 and can be redeemed repeatedly.
- Persian and Arabic numerals are normalized when checking numeric answers in the games.


## Ultimate Edition music
- The uploaded Ultimate Edition track is included as `ultimate-edition.mp3` and prepared with a short crossfade at the loop point to avoid a hard cut.
- It unlocks in the shop after more than 70 recorded correct answers/wins (71+), costs $2,000, and remains owned after purchase.
- When selected, the music plays at 50% volume in Home, Shop, and Statistics, and fades up to full volume during all active game modes.
- The audio file must stay beside `index.html`, `style.css`, and `script.js` when publishing.


## Fast & Accurate game
- Easy: one target circle per round, with a one-second touch deadline; 10 rounds, 5 points and $50 per correct circle.
- Normal: one or two target circles per round, with a one-second deadline for the complete round; 10 rounds, 10 points and $50 per correct circle.
- Hard: remember a sequence that starts at 2 circles and increases by one after each completed round up to 10; the sequence is shown one circle at a time, hidden for one second, then all target circles appear for ordered tapping. Each correct circle earns 15 points and $60.
- Leaving any game view cancels its active timer, countdown sounds, and pending next-question callbacks.
- Quiz answers normalize Persian/Arabic letter variants, spacing, punctuation, and common small typing mistakes; accepted aliases are included for selected answers. The question bank now contains 30 questions.


### اصلاحات بازی سریع و دقیق
- در حالت آسان و متوسط، اشتباه یا تمام شدن زمان باعث پایان بازی نمی‌شود؛ دایره اشتباه قرمز می‌شود و دور بعدی اجرا می‌شود تا ۱۰ دور کامل شوند.
- در حالت سخت، لمس اشتباه با قرمز شدن دایره مشخص می‌شود و همان مرحله با همان تعداد دایره دوباره اجرا می‌شود؛ بازی دیگر با یک اشتباه تمام نمی‌شود.


### Fast & Accurate – latest scoring and continuation update
- Hard mode no longer restarts or ends the game after an incorrect circle. Each incorrect selection marks that circle red, deducts 80% of one circle's reward (12 points and $48), and advances to the next sequence position. Correct selections still award 15 points and $60. Completing the sequence advances to the next stage (up to 10 circles).
- Easy and Normal modes continue to the next round when the one-second timer expires; they do not end the game early. Both modes still run through 10 rounds.
