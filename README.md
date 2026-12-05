# Workout Overview

See what a weekly training program does to every muscle, before you train it.

You write your week as a list of exercises per day. The page shows, on a front
and back body map, how much work each muscle gets, how tired it is after each
session, and how that tiredness fades until the next one.

It is plain HTML, CSS and JavaScript. There is no build step and no account:
open `index.html` in a browser. A small server comes with it for when you want
your changes saved to a file and the page on your phone (see
[Run it with the server](#run-it-with-the-server)).

![The week view: the body map with the week's plan beside it](docs/screenshot.jpg)

## What it is for

Most training plans are judged by feel. This page judges one by counting, and
answers five questions about it:

1. **Which exercise works which muscle, and how much?**
2. **How does tiredness build up between sessions?**
3. **How much work does each muscle get across the week?**
4. **Is any muscle getting more than is useful?**
5. **Is any muscle not trained at all?**

Load is counted in sets, not weight or reps, so a program can be checked
before any training data exists.

## What you see

- **The body, front and back.** Every muscle is shaded by its load, for one
  day or for the whole week. Muscles that get too much, or nothing, stand out.
- **The day's session.** Its exercises, how ready the body is going in, how
  hard the session is, how long it takes, and how the body recovers after it.
- **Weekly volume.** Every muscle ranked by its sets per week against a goal
  range, split into direct and indirect sets. Star the muscles you want to
  grow and they move to the top.
- **Whole-body recovery.** One curve for the week that shows when the body is
  still recovering and when it is ready for the next session.
- **One muscle.** Click any muscle for its week: what trains it, when its
  fatigue peaks, and whether it is trained again before it has recovered.
- **Edit.** Change a program on the page: add, remove, reorder and move
  exercises, pair two as a superset, name sessions, start new programs. The figures and charts follow
  every change at once.
- **Export.** Copy the week as text to hand to an AI assistant or a coach for
  a review.
- **On a phone.** The page fits a narrow screen and works by touch: tap a
  muscle or an exercise, slide a finger along a curve.

## Use it

1. Get the files: `git clone https://github.com/mkg0/gym-workout-overview.git`,
   or download the repository as a ZIP.
2. Open `index.html` in a browser.
3. Pick a program at the top, then a day or the week.
4. Click an exercise to see the muscles it works, and to change its sets, reps
   or rest. Click a muscle to open its details.

Changes you make on the page, the muscles you star and the program you chose
are remembered in your browser, or saved to a file when the page is run with
the server.

## Run it with the server

```
node server.js
```

It needs Node and nothing else. It prints two addresses: one for this
computer and one for the other devices on your home network, such as your
phone.

- **Your changes go into `user.json`**, beside the page: your programs, who
  you are, your own sets, reps and rest, and the muscles you starred. Every
  change is saved at once. Git ignores the file.
- **A PIN protects it.** Anyone who can reach the server can look at the page;
  changing something needs the PIN. You choose it the first time you change
  something, on the computer the server runs on. A device that has given the
  PIN is remembered for 30 days.
- **Wrong PINs make it wait.** After five wrong tries the server takes no more
  for a minute, and the wait doubles with every further wrong try, up to an
  hour. The PIN is kept only as a salted hash, in `.auth.json`. To choose a
  new one, stop the server, delete `.auth.json` and start it again.
- **Backups.** Before the first change of a day, the file as it was is copied
  into `backups/`. The last 30 are kept.
- **Notes.** A program, a day or an exercise in `user.json` may carry a
  `"note"`. The page does not show notes; it keeps them when it saves.
- **A log of done sets.** A `log.json` beside `user.json` adds a Log tab: what
  you did the last time, how each exercise and muscle has moved, and every
  logged session. `tools/log/setgraph.js` makes it from a Setgraph export;
  the page only reads it.
- **The connection is not encrypted.** The server speaks plain HTTP, which is
  fine on a home network you trust and not on a shared or public one.

`PORT=9000 node server.js` picks another port, `HOST=127.0.0.1 node server.js`
keeps it to this computer, and `WO_DIR=/some/folder` keeps the saved files
somewhere else. Without a `user.json` the page starts from the sample
programs and writes the file on your first change.

## Make it yours

Out of the box the page shows two sample programs for a default person, an
adult of 30. Run with the server, everything you change on the page is saved
to `user.json` and that is all there is to it. Opened as a plain file, there
are two ways to put in your own.

**On the page.** Click **Edit** to change a program or start a new one, and
click the profile at the top to set your sex, birth year and training hour.
Everything is kept in your browser. **Save as user.js** in the edit line
gives you a file with all of it, to keep in the folder or carry to another
computer.

**In a file.** Copy `user.example.js` to `user.js` and edit it:

| What | In `user.js` |
|---|---|
| Your week: which exercises on which day | `PROGRAMS` |
| Who the numbers are for: sex, birth year, the hour you train | `PERSON` |
| Your own sets, reps or rest for an exercise | `EXERCISES` |

`user.js` is laid over the shared data when the page loads. Git ignores it, so
your program and your details stay on your computer. What you change on the
page goes on top of the file; if the file changes later, the page asks which
one to keep.

The shared data is in `data.js`, the same for everyone:

| What | In `data.js` |
|---|---|
| The exercises, and the muscles each one works | `EXERCISES` |
| The muscles, with their recovery time and size | `MUSCLES` |
| Weekly goal, session size and recovery by age | `PROFILES` |
| The rules behind the numbers | `MODEL` |

Edit a file and reload the page. If something in it does not fit, the page
says so at the top instead of breaking.

## How the numbers work

- A set counts in full for a muscle that is a primary mover in the exercise,
  and in part (0.75 or 0.5) for a muscle that helps.
- The weekly goal is 10 to 20 sets per muscle for an adult; other ages have
  their own range.
- A session's fatigue fades over time. Each muscle has its own recovery time,
  from 36 hours for forearms and abs to 96 for the lower back.
- The week is taken to repeat, so Monday starts with what Sunday left behind.

These values are starting assumptions drawn from training research, not
measurements of you. Adjust them in `data.js` to match your own recovery.

The full description of every feature and rule is in [`project.md`](project.md).

## Files

| File | Contents |
|---|---|
| `index.html` | Page structure |
| `styles.css` | All styling |
| `data.js` | Shared data: muscles, exercise library, profiles, rules, and the sample programs |
| `user.example.js` | A starting point for your own `user.js` |
| `app.js` | Fatigue model, charts, rendering and interaction |
| `body.js`, `img/` | The body figures (generated, not edited by hand) |
| `tools/body/` | Scripts that rebuild the figures from the 3D model |
| `tools/log/` | Makes the log of done sets from an app's export |
| `project.md` | Purpose, features and the model in full |
| `docs/` | The screenshot above |

## Contributing

Issues and pull requests are welcome. The page has no dependencies and no build
step, so a change can be tried by editing a file and reloading the page. Please
keep it that way, and describe a change to the features or the model in
`project.md` as well.

## Licence

- **Code:** [MIT](LICENSE).
- **Body figures** (`body.js` and `img/`): [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/),
  because they are traced from the [Écorché](https://github.com/Charleeh/ecorche)
  3D model, CC BY-SA 4.0, which is based on BodyParts3D, © The Database Center
  for Life Science, CC BY 4.0, and Z-Anatomy by Gauthier Kervyn, CC BY-SA 4.0.
  The credit and the changes made are in [`LICENSE-FIGURES.md`](LICENSE-FIGURES.md).
