# Workout Overview

A browser page that shows how a weekly training program loads each muscle. You
pick a program, pick a day (or the whole week), and a front and back body map
shows how tired every muscle is.

It is plain HTML, CSS and JavaScript. There is no build step: open
`index.html` in a browser. It can also be run with a small server of its own,
`server.js`, which saves what is changed on the page to a file and lets other
devices on the home network open it.

## What it is for

The app answers five questions about a program:

1. **Which exercise affects which muscle, and how much?**
2. **How does tiredness build up between sessions?**
3. **What is the overall hit on each muscle across the week?**
4. **Is any muscle overtrained?** (judged by sets)
5. **Is any muscle not trained at all?**

Everything on the page exists to answer one of these. Anything that does not
should be left out.

## Focus points

- **The body is the main thing.** The front and back figures carry the answer;
  the exercise list and charts around them are supporting detail.
- **Simple to use.** One program selector, one row of days, the figures, and
  the day's exercises. Analysis sits below, out of the way.
- **Sets are the unit.** Load is counted in sets, not weight or reps, so a
  program can be judged before any training data exists.
- **Accumulation matters as much as the single day.** A day view shows that
  day's work plus whatever is left over from earlier sessions.
- **Extremes must be obvious.** Overtrained and untrained muscles stand out on
  the figures and are also listed in words.
- **Detail where it counts.** Muscle groups are split where training differs:
  three delt heads, upper and lower chest, upper, mid and lower traps, lower back
  separate from lats, adductors separate from quads.
- **Say what the data shows.** Each analysis section opens with a sentence
  stating its finding, so the charts do not have to be decoded first.

## Features

### Profile
- The numbers are set for one person: their sex and birth year (or age) are
  in `user.js`, or the default person in `data.js` is used. The page works out
  their age and picks the profile for it.
- A profile sets the weekly goal, the weekly upper limit, the size of a full
  session and how long muscles take to recover.
- The page shows which profile is in use.
- **Changing the person on the page:** click the profile to set the sex, the
  birth year and the hour of training. The change is kept in the browser and
  takes the place of the file's; one step goes back to the file's.

### Program and day selection
- Program selector.
- One entry per day, Monday to Sunday, each with its number of sets. Rest days
  are included: they show the fatigue still left from earlier sessions and name
  the next session.
- A **Week** entry that sums every training day. The page opens on it.

### Changing a program on the page
**Edit** turns the page itself into the editor: the figures, the numbers and
the charts follow every change at once.

- **Add an exercise** to the selected day by typing part of its name or a
  muscle it works. Pointing at a match shows the muscles it works on the
  figures before it is added. Adding one to a rest day makes it a session.
- **Take an exercise out**, **change the order** by dragging or one place at a
  time, and **move an exercise to another day**.
- **Make a superset** of an exercise and the one above or below it, or end
  one. A superset is two exercises; it moves as one when the order changes,
  and ends when one of the two is taken out or moved to another day.
- **Name a session**, **copy a session** from another day onto a rest day, or
  **make a day a rest day**.
- **Programs:** rename the program, start a new empty one, duplicate it or
  delete it.
- Steps that cannot be taken back (deleting a program, emptying a day,
  discarding the changes) ask first.
- **Where the changes are kept:** in the browser. From the first change on,
  the page shows its own copy of the programs in place of the file's.
  **Discard changes** goes back to the file's.
- **Save as user.js** gives a `user.js` that holds the programs, the person
  and the sets, reps and rest as the page has them, to put in the folder.
- If the programs in the file change after they were changed on the page, the
  page says so and lets the person choose which to keep.
- **Run with the server**, the changes are saved to `user.json` at once
  instead, and there is nothing to discard or to save as a file (see "Saving
  with the server").

### Saving with the server
- `node server.js` serves the page to this computer and to the home network.
- Everything the person changes is written to one file, `user.json`: the
  programs, who the numbers are for, their own sets, reps and rest by
  exercise, and the muscles they starred. Nothing of it is kept in the browser
  then, except which program is chosen.
- Every change is saved a moment after it is made. A line at the top of the
  page says when a change has not been saved yet, with a way to save it.
- **PIN.** Looking at the page is open; changing something asks for a PIN in a
  pop-up when the device has not given it. The first PIN is chosen on the
  first change, and only on the computer the server runs on. A device that has
  given it is remembered for 30 days.
- **Wrong PINs.** After five wrong tries the server takes no more for a
  minute; the wait doubles with every further wrong try, up to an hour. Tries
  from the computer itself and from the network are counted apart, so a device
  that guesses cannot lock out the person at the computer.
- **Changed somewhere else.** A save is only taken from a page that has the
  newest state of the file. When the file was changed on another device, or by
  hand, since the page was loaded, the page says so and offers to load it
  again; the change made on that page is not saved.
- **Backups.** Before the first change of a day the file is copied aside; the
  last 30 copies are kept.
- **Notes.** A program, a day and an exercise may carry a note in the file.
  Notes are not shown on the page; they are kept when it saves.
- Without a `user.json` the page starts from the default person and the
  sample programs, and the file is written on the first change.
- Opened as a plain file, or from a web host without the server, the page
  works as before and keeps changes in the browser.

### Day summary
- The selected day's name, with its number of sets, exercises, minutes and
  overloaded
  muscles. For the week: total sets, muscles over the upper limit and untrained
  muscles.
- A scale explaining how fatigue is shown on the figures.

### Body figures
- Front and back figures with 20 muscle regions, traced from a real anatomical
  model.
- **Day view:** each muscle shows its fatigue right after that day's workout,
  as a share of a full session's load.
- **Before the session:** on a training day a switch shows the fatigue each
  muscle carries into the session instead. Every day opens on "after the
  session" again.
- **Week view:** each muscle shows its effective sets for the week. The tone
  keeps deepening from the weekly goal to the upper limit, so a muscle just at
  its goal can be told from one close to the limit. One past the upper limit
  is marked as over.
- A muscle the program never trains is told apart from one that is trained
  but rested, in both views.
- Point at a muscle for its numbers; click it to open its detail.
- **The selected muscle** has one line round its overall form, not one round
  each of the shapes it is made of.
- **Parts of a muscle:** seven muscles are shown in their parts. The mid /
  lower chest as mid chest and lower chest, the triceps
  as long head and lateral head, the biceps as biceps brachii and brachialis,
  the glutes as gluteus maximus and gluteus medius, the quads as rectus femoris and vasti, the calves as
  gastrocnemius and soleus, and the forearms as brachioradialis, flexors and
  extensors. On the figures each part always has the tone of its own fatigue
  on a day, or of its own sets in the week view, so two parts of one muscle
  can differ. Pointing and clicking are as for any muscle: pointing at the
  muscle makes all of it stand out, and a click selects it. In the selected
  muscle a part is pointed at: the rest of the body fades, and the muscle's
  other parts fade too, though less. Clicking a part selects it, and the line
  is then round that part. A muscle without parts is let go by a second
  click, as before. A part's fatigue is for the figures only: goals, the
  fatigue charts, the session's rating and the week's work stay with the
  whole muscle.

### Exercises
- The selected day's exercises: name, sets × reps, and the muscles worked,
  split into primary, strong secondary and secondary.
- **Point at an exercise** and the figures show only the muscles it works,
  the three levels told apart. A muscle that has parts is shown part by part,
  each in the colour of what the exercise gives that part: in a machine chest
  press the lateral head of the triceps is secondary and the long head paler. A
  part that gets less than a secondary mover does is paler still.
- **Notes beside the body:** for the exercise that is shown, every muscle it
  works has a short note just outside the body, with a fine line to the
  muscle: the muscle's name and the sets the exercise gives it. Nothing is
  written on a muscle. A muscle that has parts has a note for each part, so the
  notes say how the exercise reaches them. A note is on the figure that shows
  more of its muscle, to the left of the front figure and to the right of the
  back one, level with the muscle where there is room and at the nearest
  height otherwise; notes keep the order of their muscles, so the lines do not
  cross. An exercise of the library that is not in a day yet says the
  muscle's role where the sets would be.
- **Click an exercise** to hold that view; click again to release it. This also
  works from the keyboard.
- **Sets, reps and rest belong to the exercise**, so they are the same on
  every day it is in, unless a day gives its own in the program. An exercise that gives none takes the usual 3 × 10–15 and
  2 minutes of rest. The library gives a rep range to every exercise that is not a single-joint one:
  8–12 for lifts over more than one joint, 6–10 for squats, chin-ups and pull-ups, 5–8 for the
  deadlift, 8–15 for calves and 10–20 for the lateral raise and the reverse fly. A plank is held and has no reps.
- **Changing them on the page:** while an exercise is held, its sets (one at a
  time), its reps (typed in) and its rest between sets (in 15-second steps)
  can be changed, or all three reset at once. A change holds on every day the exercise is in, is
  kept in the browser, and everything on the page follows it: the figures, the
  weekly sets, the session's length and the export.
- **Session length:** each session shows about how long it takes, worked out
  from its sets and rest times.
- **Exercise length:** each exercise shows how long it takes, from its first
  set to the end of its last rest.
- **Supersets:** two exercises done in turn, each in the other's rests, are
  shown joined and marked as a superset. They share a number in the list. The
  first shows the time it takes on its own; the second shows, with a plus, what
  it adds to that. A superset is set in the program or made on the page while
  it is being changed.
- **Point at a muscle** and the exercises that do not hit it fade, while its
  name is marked in the ones that do.
- In the Week view there is a week plan with one line per day, showing the size
  of each session; click a line to go to that day.

### One muscle
Opens beside the figures when a muscle is selected, in place of the day's
exercises, and closes back to them.
- A sentence on when its fatigue peaks and how much is left when it is trained
  again.
- Four figures: sets per week against the goal, sessions, peak fatigue and
  recovery time.
- **Its parts:** for a muscle that has parts, the sets each part gets in the
  week. Choosing a part shows it on the figures and turns the list of
  exercises into that part's, with what each exercise gives it.
- **What hits it, by part:** for a muscle that has parts, every exercise in
  the list has one bar per part, in the part's own colour, so it shows which
  part the exercise works more and which less. Pointing at an exercise there
  shows it on the figures as pointing at it in a day's list does.
- **Fatigue through the week:** the muscle's fatigue hour by hour, drawn as
  the body's is. The curve tells apart the hours the muscle is still
  recovering and the hours it is ready to be trained again, and marks a stretch
  that the next session cuts short. The ready level and the upper limit, one
  full session, are drawn in, and the heading says how many hours it takes to
  be ready again. Each session is marked with its peak and the sets it adds,
  and a session that came before the muscle had recovered is flagged with the
  fatigue still left. A broken line marks where the week is now. Pointing
  along the curve gives the level at that hour.
- **What hits it:** every exercise that contributes, with the day, its role and
  the sets it adds.

### The day
For a training day, four readings side by side. Each one marks the range
recommended for a good session and says whether the session is in it, below
it or above it:
- **Ready going in:** how recovered the muscles it trains are when it starts,
  and which of them still carries the most from earlier days.
- **How intense it is:** light, productive, heavy or too much, on a line that
  runs from light to productive. On the same line, one mark per muscle the
  session trains directly shows how far that muscle gets, with the session's
  mark as their average, and marks the muscles that are close to or over a
  full session. Pointing at a mark shows that muscle's numbers, as pointing at
  it on the figures does; choosing it opens that muscle. The reading says what
  share of the sets they need that day the muscles get, and names the ones
  that fall furthest short and those that end above a full session or were
  trained before they had recovered.
- **Session duration:** its length, split into time spent on sets and time
  spent resting, the exercise that takes the longest, and what the session's
  supersets save.
- **Body fatigue:** how much the session adds to whole-body fatigue, and its
  course from going into the session to the next one: the level it starts at,
  the moment the body is ready for a session again, and whether that is before
  the next one. Where now falls between those hours, a broken line marks it.
  Pointing along the curve gives the level at that hour.

For a rest day: which muscles are still recovering, and how ready the next
session's muscles will be.

### Weekly volume
- **Weekly work:** how much work the week holds, on one scale of five steps:
  maintenance, light, recommended, high and too much. It is read from the
  weekly sets of the eight muscles the person trains the most, and the steps
  follow the person's profile. The scale carries no figure. Pointing at a step
  says what a week on it does. Pointing at the week's mark says the sets the
  counted muscles get on average, which step the week is on and where the
  next one starts.
- Every muscle ranked by effective sets per week, split into direct sets
  (primary mover) and indirect sets (strong secondary, counted at 0.75, and
  secondary, counted at half).
- The range from the weekly goal to the upper limit is marked, and sets beyond
  the limit are shown separately.
- The recommended and the high range are marked behind the bars. Pointing at
  a muscle says which of the five steps its week is on and how many sets the
  next one is away.
- Beside its sets, every muscle says how much fatigue it carries, on average,
  going into the sessions that train it, with a mark whose colour runs from
  green through yellow and orange to red as the figure rises. Pointing at the
  muscle gives the figure day by day.
- When the parts are open, a muscle that has parts has a row for each part under its own, set in, with
  the part's sets in the week as one solid bar, told apart from a muscle's bar. Pointing at such a row makes the part stand out
  on the figures; clicking it selects the muscle and that part.
- Every muscle is always listed. The rows of the parts are folded away at
  first; a button under the chart opens them and folds them away again. The
  choice is kept in the browser.
- A muscle can be starred as a target for growth. Starred muscles are listed
  first, as a group of their own above the rest of the ranking, and are told
  apart from the others. The stars are kept in the browser and
  hold in every program.

### Whole-body recovery
- A sentence on when the body is most and least tired, and which session it is
  least ready for.
- **Body fatigue through the week:** one curve for the whole body, hour by
  hour, with every session and every rest day marked, and a broken line where
  the week is now. Pointing at a session's
  mark gives its name, its sets and exercises, how long it takes, and body
  fatigue going in and after. The curve tells apart
  the hours the body is still recovering from a session and the hours it is
  ready for one, and marks a stretch that the next session cuts short.
- **Ready again:** the chart marks the level under which the body counts as
  ready for a session. The heading says how many hours it takes to get back
  there after a session.
- **Upper limit:** the chart marks the height past which more work stops
  being useful, and the section says whether the week's highest point is under
  the height a fully covered week reaches, between the two, or over the limit.
- Rest days, the longest run of training days in a row, and the shortest gap
  between two sessions that load the same muscle, set against the time that
  muscle needs.

### Export
- **Export** copies the week of the chosen program as text (Markdown), to give
  to an AI assistant that looks for problems and improvements. The same text
  can be saved as a file, `workout-<program id>.md`.
- It always covers the whole week, whichever day is open, and uses the rest
  times set on the page.
- It holds only what the page shows:
  - how to read the numbers (what a set counts, fatigue, the weekly goal), and
    that weights and effort are not recorded;
  - the person and profile;
  - the week: every day with its session, sets, length, readiness and body
    fatigue, plus rest days and the shortest gap for one muscle;
  - every session: its exercises in order with sets, reps, rest and muscles,
    and for each muscle it trains the sets, fatigue going in and after, when
    it is trained again and the fatigue it takes into that session;
  - every rest day: the muscles still recovering;
  - the week per muscle: sets, sessions, peak fatigue, recovery time and where
    it stands against the weekly goal;
  - what the page marks: muscles over, under or without weekly sets, and per
    session the rating, overloaded muscles, muscles trained too soon and
    wasted sets.

### The log
- A person's data may come with a **log**: the sets they have done, each with
  its exercise, weight, reps and time. The page then has one more tab, **Log**,
  beside the days and the week. Without a log the tab is not there.
- The log is about what was done, not what is planned, and has no body
  figures. Nothing in it can be changed on the page.
- **The time looked at** is chosen at the top and holds for the whole tab: the
  last 4 weeks, the last 12 weeks, or the time since the chosen program was
  started. The choice is kept in the browser.
- **Verdict:** every exercise and every muscle gets one word for that time:
  rising, flat or falling. An exercise whose best set has been the same for
  four sessions or more in a row is stalled, whatever it did before, and says
  for how many. One with too few sessions to compare is new; one taken up
  again after a long break is resumed, and is set against its last session
  before the break, with that session's date.
- **Overview:** how many exercises are rising, flat, stalled, falling, and
  new or resumed; the biggest gain and the biggest drop; the stalled ones by
  name; and how many of the starred muscles are rising, with the ones that
  are not.
- **Muscles:** every muscle with its verdict and the change of its estimated
  strength, from the exercises that train it as a primary mover, which are
  named beside it: every one of them done in the time looked at. The starred
  muscles lead. Muscles with nothing to measure in that time share one line
  at the end; one that has a history opens from there. It stands in for
  growth; size is not measured.
- **How a section is read:** each section opens with one sentence. How its
  numbers are worked out is behind "How this is read" in that sentence.
- **A muscle's history:** a click on a muscle opens how its estimated strength
  has moved over the whole log, with a point for each session. Every value is
  set against where the muscle stood when the time looked at began, so the
  chart reads the same change as the muscle's row. The line follows the
  sessions over weeks: a muscle is not taken to gain or lose strength in one
  session, and it loses more slowly than it gains. A fainter line shows what
  each session alone says. Under the chart are the muscle's exercises with their verdict, change
  and the two sets it is read from, for the time looked at.
- **Charts of the log** (an exercise's and a muscle's) cover the whole log
  whatever time is looked at. They open on the last three months, which fill
  the width; earlier sessions are reached by scrolling the chart sideways or
  dragging it with the mouse. They have round values on the left and every
  month named under them, and show the time looked at as a band. The pointer
  anywhere on a chart marks the nearest session and says what was done in it;
  a finger does the same.
- **What was added:** beside an exercise's sets stands what they added, each
  as its own figure: "+2.5 kg", "+3 reps", "+1 set". In its list of sessions
  that is against the session before: the weight of the heaviest set, the
  reps set by set where the weight is no less, and the number of sets. In its
  row it is the best set now against the best set then. Only what went up is
  said.
- **Above the program:** wherever sets are shown, reps over the top of the
  reps the program gives the exercise are marked, and so is every set past
  the program's number of sets. Fewer reps or sets are not marked. Beside
  such sets stands an exclamation mark; pointed at or touched, it says what
  is above and what the program gives the exercise. Only sessions of the
  program trained now are marked, and only while that program is the one
  looked at: sets done before it was started were not done by its numbers.
- **Exercises:** one row per exercise with its verdict, its change in percent,
  and the two sets the change is read from: the best set it had when the time
  began, with its date, and the best set of its last session. A line shows
  its sessions in between. The program's exercises come first; the others are
  folded away. A switch narrows the list to one day of the program, in that day's
  order: any training day can be chosen, and one of them is named as the day
  that is trained next. That is today's day until its session is over by the
  clock (the hour the person trains and the length worked out for the day),
  else the first training day after it. Choosing it follows along as the days
  pass; choosing another day stays on that day. An exercise of the day with
  no sets in the log is listed as such. The choice is kept in the browser.
  A click opens the exercise: its estimated maximum now and at
  its highest, every session as a point over time, with the sets of a point
  shown when it is pointed at, and its last ten sessions as a list.
- **Programs:** every session belongs to the program that was being trained
  on its day, so it shows when the program changed: the list of sessions has
  a line with the program's name and date where it was started, and every
  line over time has a mark with its name on that day.
- **Sessions:** every logged session, the newest first, with how many of its
  exercises went up, stayed flat and went down against the time before, its
  length, its sets and the usual time from one set of an exercise to the next. A session
  that matches a day of its own program is named after it and shows the length
  and the sets the program has for that day. A click opens a session: its
  exercises in the order they were started, with the sets of each, and a mark
  on two that were done in turn. Each exercise is set against the time
  before it: what was added, the sets of that time with its date, its
  estimated maximum (or most reps), the change of the estimated maximum with
  its verdict, and a note when it is the highest the log had seen by then.
- **How sets are written:** the weight, then the reps of each set; sets in a
  row with the same reps are written once with their number, so four sets of
  ten are "4×10" and 10, 10, 10, 8 is "3×10, 8". For an exercise done at body
  weight, the reps come first and the body weight is a note after them.
- The log is made from an export of the app the sets are logged in; see "The
  log file".

### On a phone
- The page fits a narrow screen: everything is in one column, and the week is
  one line of days by their short names, a day with a session marked.
- A touch does what a click does: it selects a muscle, or holds an exercise.
  Nothing has to be pointed at.
- **Small figures:** the exercises are under the figures. While an exercise is
  held and the figures are out of view, they are shown in small beside the
  list, with the muscles it works; a touch on them goes back to the large ones.
- **Curves:** a finger on a curve shows the value there and can be slid along
  it; the value stays until the page is touched somewhere else or moved.
- What Export did is said at the foot of the screen.

### Other
- The chosen program is kept in the address (and in the browser), so a reload
  opens the same program.
- Deep links: `index.html?program=full-body&tab=week&muscle=lats`
  (`tab` is `0`–`6` for Monday–Sunday, `week`, or `log` when there is a log).

## How the numbers work

All of these are set in `data.js` (the person also in `user.js`), and nothing
on the page is typed in by hand: every figure, chart and sentence is worked
out from those files when the page loads. Change a value, reload, and the page follows.

| Rule | Value | Where to change it (`data.js`) |
|---|---|---|
| A set for a primary mover counts as | 1 effective set | `P` |
| A set for a strong secondary mover counts as | 0.75 effective set | `M` |
| A set for a secondary mover counts as | 0.5 effective set | `S` |
| Hour at which a day's session ends, when the person gives none | 18:00 | `MODEL.workoutHour` |
| Share of fatigue left when a muscle counts as recovered | 10% | `MODEL.recoveredAt` |
| Left-over fatigue that counts as "not recovered" | a quarter of a full session | `MODEL.rehitCarry` |
| Smallest new load for "trained before recovered" to apply | 2 effective sets | `MODEL.rehitLoad` |
| Rest between sets, unless an exercise gives its own | 2 minutes | `MODEL.restSeconds` |
| Sets and reps, unless an exercise gives its own | 3 × 10–15 | `MODEL.sets`, `MODEL.reps` |
| Time one set takes | 45 seconds | `MODEL.setSeconds` |
| Time a round of a superset takes more, for changing between its two exercises | 15 seconds | `MODEL.switchSeconds` |
| Share of the weekly goal under which work counts as maintenance | a third; half for the Senior profile | `MODEL.weekKeep`, a profile's `weekKeep` |
| How far from the weekly goal to the upper limit work counts as high | halfway | `MODEL.weekHigh` |
| Muscles the week's work is read from: the most trained ones | 8 | `MODEL.workMuscles` |
| Fatigue a muscle carries into its sessions at which its mark is yellow, orange and red | 5%, 10%, 25% | `MODEL.carryTones` |
| Recommended readiness going into a session | 90% or more | `MODEL.readyGood` |
| Share of the needed sets from which a session is productive; share of a full session from which it is heavy | 50%; 90% | `MODEL.productive` |
| How fast the effect of extra sets fades (1 = not at all) | 0.5, a square root | `MODEL.returns` |
| Recommended session length | 30 to 90 minutes | `MODEL.sessionMinutes` |
| Recovery time per muscle (Adult profile) | 36 h to 96 h | `MUSCLES`, `recovery` |
| How much a muscle counts in whole-body fatigue | 0.3 to 1.6 (lats = 1) | `MUSCLES`, `size` |
| Who the numbers are for | an adult of 30, unless `user.js` says | `PERSON` |
| Hour of the day the person trains | none given: the hour above is used | `PERSON.workoutHour` |

The profile for the person's age sets the rest (`PROFILES`):

| Profile | Age | Weekly goal | Weekly upper limit | Full session (100% fatigue) | Recovery time |
|---|---|---|---|---|---|
| Adult | 18 to 39 | 10 sets | 20 sets | 10 sets | as listed |
| Masters | 40 to 59 | 10 sets | 18 sets | 9 sets | 15% longer |
| Senior | 60 and over | 8 sets | 15 sets | 8 sets | 30% longer |

- **Weekly goal and upper limit.** Research on young adults puts most of the
  efficient muscle gain at about 10 weekly sets per muscle, with smaller
  returns up to about 20. A muscle below the goal is "below goal", from the
  goal to the upper limit it is "goal reached", and above that it is "more
  than useful".
- **Full session.** Research puts the useful limit for one muscle in one
  session at about 11 sets; 10 is used.
- **Masters and Senior values are estimates.** Research supports the
  direction (lower volume still works, recovery may be slower) but gives no
  exact numbers for these ages.
- **Weekly work.** Counted are the eight muscles with the most sets in the
  week. Their weekly sets are averaged, every muscle counting the same, and
  the average is read on the five steps. It answers whether the muscles a person trains get
  enough work; it does not see the muscles that are left out, which the chart
  under it shows. Eight is a choice: research gives no number of muscles a
  person trains.
- **The five steps.** For the week's work and for one muscle alike: under a
  third of the weekly goal the work counts as maintenance (half the goal for
  the Senior profile, as older people need more to keep muscle), up to the goal
  as light, from the goal to halfway to the upper limit as recommended, from
  there to the limit as high, and above the limit as too much. For the Adult
  profile the marks are 3.3, 10, 15 and 20 sets a week. The goal and the limit
  come from the profile. The two other marks are a judgement: research gives
  the direction (little is needed to keep muscle; more sets give more growth,
  each one adding less) but no sharp steps, and no agreed upper end.
- **Fatigue a muscle carries in.** Going into a session that trains it, a
  muscle carries what earlier days left in it, as a share of a full session.
  The figure in the chart of weekly sets is the average over the days the
  muscle is trained, every day counting the same, whether the muscle is a
  primary mover that day or only helps. Its colour is a spectrum: green at
  none, yellow at 5%, orange at 10%, the level under which a muscle counts as
  ready, and red from 25%, the share that counts as not recovered. The 5% is
  a choice. An average can hide one day that is higher; the day-by-day figures
  show it.
- **Parts of a muscle.** A part gets an exercise's sets for its muscle, times
  the share of them that reaches the part: all, most (0.75), half or little
  (0.25). An exercise that says nothing counts in full for every part, so the
  parts of a muscle can add up to more than the muscle. A share says where an
  exercise's work goes, not how much work there is.
  - Triceps: a press counts half for the long head, as presses grow the
    lateral head more and a triceps extension the long head more (Brandão
    2020). Every extension counts in full for both heads. With the arm
    overhead all heads grow more than with the arm at the side, the long head
    no more so than the others (Maeo 2022), so a pushdown is not given less for
    the long head.
  - Glutes: hip extension is counted for the gluteus maximus and little for
    the medius; moving the leg out to the side the other way round, with half
    for the maximus, whose upper part helps there.
  - Biceps: a neutral or overhand grip is counted a little less for the biceps
    brachii than for the brachialis.
  - Quads: a lift that straightens hip and knee together (squat, leg press,
    lunge, deadlift) counts a quarter for the rectus femoris, which crosses
    the hip and hardly grows from such lifts while the vasti do (Kubo 2019,
    Zabaleta-Korta 2021). A leg extension counts in full for both.
  - Calves: a seated raise counts a quarter for the gastrocnemius, which is
    slack with the knee bent, and in full for the soleus (Kinoshita 2023). A
    standing raise counts in full for both.
  - Forearms: holding a weight counts for the flexors and half for the
    extensors, which keep the wrist still. The brachioradialis bends the
    elbow: in full with the palm down or turned in, a little less with the
    palm up, a quarter where the arm stays straight.
  - Mid / lower chest: a flat press and a fly count in full for both. Dips
    count a little less for the mid chest and an incline press half for the
    lower chest, as the lower fibres pull the arm down and the angle of the
    press moves the work along the chest (Lauver 2016, Chaves 2020). The model
    has the chest below the collarbone part as one structure, so the line
    between the two parts is drawn by hand, as anatomy and training diagrams
    draw it: the lower chest is a band along the muscle's lower edge, narrow
    at the armpit and widest under the middle of the muscle.
  - A part's fatigue is the muscle's own calculation run on the part's sets,
    with the muscle's recovery time. It colours the figures and nothing else.
  The triceps, quads and calves shares follow research. The others follow how
  the muscles work and are judgements: the one for the biceps is weak, as
  measurements find the biceps about as active with any grip, and the forearms
  have no growth measured part by part at all. A hidden structure is counted
  with its neighbour: the medial head of the triceps with the lateral, the
  gluteus minimus with the medius, the vastus intermedius with the other
  vasti.
- **Session length.** Every set takes the set time and is followed by its
  exercise's rest, except the last set of the session. Warm-up is not counted.
- **Supersets.** A round is one set of each of the two exercises. It lasts as
  long as the one that needs longer for a set and its rest, and no less than
  the two sets, so each exercise keeps its own rest between its own sets. Going
  from one exercise to the other and back adds the switch time to every round. Sets
  that one has more of than the other are done on their own after the rounds.
  A superset changes only the time: sets, fatigue and recovery are counted as
  before. This is a rule of thumb, not a research finding.
- **Fatigue decay.** Each session's fatigue fades exponentially. A muscle's
  recovery time is the point where the "recovered" share of a session's fatigue
  is left.
- **Weekly repeat.** The program is assumed to repeat every week, so Monday
  starts with whatever Saturday left behind.
- **Workout time.** Each day's fatigue is read at the hour the person trains,
  or at the usual hour when they give none. The hour is not shown with the
  profile.
- **Body fatigue.** Every muscle's fatigue, as a share of a full session,
  averaged across the body with larger muscles counting more.
- **Readiness.** For one session: how recovered the muscles it trains are when
  it starts, each weighted by the sets it gets that day.
- **How intense a session is.** For every muscle the session trains as a
  primary mover, today's sets are set against the sets it needs from this
  session to reach its weekly goal: the goal divided by the number of sessions
  that train it, and never more than a full session. The session's dose is the
  average of that, larger muscles counting more. Its effect is the same
  average after each muscle's share has gone through a curve of fading
  returns: the share to the power `MODEL.returns`. With 0.5, a quarter of the
  sets gives half the effect and half the sets 71%. Fatigue carried in from
  earlier days plays no part; it belongs to readiness. The session is
  productive from the effect that the productive share of the sets gives (71%
  for half the sets), and light below it. It is heavy when one muscle
  gets close to a full session in the day, and too much when a muscle ends
  above a full session or was trained before it had recovered.
- **Body ready for a session.** The body counts as ready when its fatigue is
  back under 10%: the other side of the 90% readiness mark, so it follows
  `MODEL.readyGood`.
- **Goal and upper limit for body fatigue.** Neither is a setting of its own.
  They are where body fatigue would peak if every muscle got its weekly goal,
  or its weekly upper limit, split evenly over the days the program trains on.
  They follow from the weekly goal, the training days and the recovery times.
- **Recommended ranges.** The productive range follows the research on sets
  per muscle in one session. Research finds that returns fade as sets are
  added; the square-root shape used for it is an assumption. The readiness
  mark and the session length are rules of thumb, not research findings.

These values are starting assumptions, not measurements. Adjust them to match
your own recovery.

### Check of the data
When the page loads it checks `data.js`, `user.js` and what the browser keeps. Anything that does not fit is left out
or given a stand-in value, and listed at the top of the page: an exercise that
is not in the library, a muscle name that is not in `MUSCLES`, a missing number
of sets, recovery time or size, a program without seven days, a rule outside
its range, a birth year or profile that does not fit, or a muscle that has no
region on the figures.

## Shared data and your own data

The data is in two files:

- **`data.js`** is shared by every copy: the muscles, the exercise library, the
  profiles by age and the rules above. It also holds what the page starts
  with: a default person, an adult of 30, and two sample programs.
- **`user.js`** is one person's own data: who the numbers are for (sex, birth
  year or age, the hour they train), their programs, and their own sets, reps
  or rest for an exercise where these differ from the library's. It is not
  part of the repository, so it stays on that person's computer.

When there is a `user.js`, its person and its programs take the place of the
default ones, and what it gives for an exercise goes over the library's entry.
Without it the page runs on the defaults. To make one, copy `user.example.js`
to `user.js` and change it.

Run with the server, a third file takes the place of `user.js` and of what the
browser keeps: **`user.json`**, which the server reads and writes. It holds
the person, their own sets, reps and rest by exercise, the starred muscles and
the programs, and may hold notes. It is not part of the repository either.

### The log file
Run with the server, a person's log lies beside `user.json` as **`log.json`**.
The server hands it to the page with the saved data, for reading only, when it
belongs to that person: its `"user"` is the `"id"` in `user.json`. It is not
part of the repository.

- `tools/log/setgraph.js` makes it from a set export (CSV) of the Setgraph
  app: `node tools/log/setgraph.js <export.csv> <log.json>`.
- **Names:** the file holds a list of the exercise names as they were logged,
  each with the exercise of the library it is, or none. The matching is done
  once, by hand, and kept in the file; a later export only needs a line for a
  name that is new, and the tool stops, writing nothing, until it has one. A
  name marked `"body"` is logged with the person's body weight.
- **Sessions:** one per day that has sets. A set is its name (by its place in
  the list), kg, reps and the seconds since the session's first set, plus the
  RPE where its note gave one.
- `"since"` leaves out everything before a day.
- **Progress** is tracked by the name as logged, so two machines for the same
  exercise keep their own lines; **muscles** come from the library's exercise.
  A name with no exercise of the library is listed in its sessions and counts
  for no muscle.
- **Estimated maximum:** the best set of a session, as weight × (1 + reps ÷ 30).
  An exercise logged with body weight is read by its reps in its own row, and
  by the estimated maximum with the body weight as the weight where a muscle's
  change is worked out.
- **An exercise's change** over the time looked at: its estimated maximum at
  the end of that time against the one it had when the time began. Both are
  the average of two sessions, so one good or bad day does not make the
  change: its last two in the time, against the two it starts from. Those
  are its last two before the time, unless they lie further back than the
  time is long (or than four weeks, if that is more); else its first in it.
  With fewer than four sessions to read from it is one against one. The two
  sets shown beside the change are the best of the later session of each
  pair. A change within 1.5% either way is flat. With fewer than three
  sessions in the log an exercise is new. With one session in the time and
  nothing in reach before it, it is resumed: set against its last session
  before the break, and left out of the biggest gain and drop.
- **Stalled:** the best set of the last four sessions or more is the same
  (the estimated maximum within half a percent), with no break of more than
  12 weeks between them.
- **A session's result:** each of its exercises against its own session
  before, by the same 1.5%.
- **Programs:** the file lists the day each program was started, with the
  program's id. A session belongs to the last program started by its day;
  sessions before the first belong to none. A line is added when the person
  changes to another program, or starts a changed version of the same one
  (the same id again). A third field names a program that is no longer in
  `user.json` or has changed since. "This program" is the time since the
  program of the last session was started. A session is one of its program's
  days when most of the two's exercises are shared.
- **A muscle's history** is worked out in two steps.
  - What the sessions say: it starts at zero at the muscle's first session.
    Every later session of an exercise that trains it as a primary mover moves
    it by that exercise's step from its session before, counted by the
    exercise's share of the muscle's sets in the 12 weeks up to the session. A
    first session of an exercise, and one after a break of more than 12 weeks,
    moves nothing.
  - What the muscle is taken to be: at each session the line closes a part of
    its distance to what the sessions say. The longer since the session
    before, the more of it: about two thirds in 3 weeks upwards, and in 10
    weeks downwards. So one weak session barely moves it, and a gain shows
    over weeks.
- **A muscle's change** over the time looked at is how far that line has
  moved in it, from where it stood when the time began.
- **The program's range** for an exercise is the top of its reps ("8–15": 15)
  and its sets, the most that any day of the chosen program gives it. It
  holds for the sessions that belong to the program of the last session.
- **A session's length** runs from its first set to its last. Times are those
  of logging a set, so "set to set" holds the set as well as the rest.

Without the server, what is changed on the page itself is kept in the browser, on top of both
files: sets, reps and rest, the starred muscles, the chosen program, and the
programs and the person once they are changed there (see "Changing a program
on the page"). A program or person changed on the page takes the place of the
file's until the change is discarded.

## Programs

The two sample programs in `data.js`:

| Program | Mon | Tue | Wed | Thu | Fri |
|---|---|---|---|---|---|
| Full body: Mon, Wed, Fri | Full body A | – | Full body B | – | Full body A |
| Upper / lower: Mon, Tue, Thu, Fri | Upper 1 | Lower 1 | – | Upper 2 | Lower 2 |

Each program is analysed as if it repeated every week.

| Session | Exercises, in order |
|---|---|
| Full body A | Back squat, bench press, lat pulldown, lateral raise, tricep pushdown (rope), leg curl, cable crunch |
| Full body B | Deadlift, incline dumbbell press, seated cable row (narrow grip), dumbbell shoulder press, barbell curl, leg press, standing calf raise |
| Upper 1 | Bench press, barbell row, overhead press, lat pulldown, barbell curl, tricep pushdown (rope) |
| Lower 1 | Back squat, Romanian deadlift, leg press, leg curl, standing calf raise, cable crunch |
| Upper 2 | Incline dumbbell press, pull-up, lateral raise, seated cable row (narrow grip), hammer curl, overhead triceps extension, face pull |
| Lower 2 | Deadlift, walking lunge, leg extension, hip thrust, seated calf raise, hanging leg raise |

To use a program of your own, give `user.js` a `PROGRAMS` list. A day lists its
exercises by id; they come from the `EXERCISES` library in `data.js`, where an
exercise can also give its own sets, reps and rest, and a day can give an
exercise different ones for that day. A set count can be a range, such as 3–4:
the page shows the range and counts its middle. Reload the page to see a
change: it asks for its files afresh on every load, so the browser never shows
an older copy of them.

## Files

| File | Contents |
|---|---|
| `index.html` | Page structure |
| `styles.css` | All styling |
| `data.js` | Shared data: muscles, exercise library, profiles by age, the rules the numbers follow, and the default person and sample programs |
| `user.js` | One person's own profile, programs and sets (not in the repository) |
| `user.example.js` | A starting point for `user.js` |
| `server.js` | Serves the page and saves what is changed on it, behind a PIN (plain Node, no packages) |
| `user.json` | What the server saves: one person's programs, profile, sets and stars (not in the repository) |
| `log.json` | One person's log of done sets, read by the server (not in the repository) |
| `tools/log/` | Makes `log.json` from an app's export |
| `body.js` | Body map shapes (generated, do not edit by hand) |
| `img/` | Shading images for the two figures (generated) |
| `app.js` | Fatigue model, charts, rendering and interaction |
| `tools/body/` | Scripts that rebuild `body.js` and `img/` from the 3D model |

## Body figures: source and licence

The figures are traced from the [Écorché](https://github.com/Charleeh/ecorche)
3D model. The model is rendered from the front and the back; the visible part
of each muscle becomes one outline, and a plain render of the same views
supplies the shading.

- The figure artwork in `body.js` and `img/` is a derivative of that model and is shared
  under the same licence, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
  The rest of the project is not affected.
- Credit: Écorché (github.com/Charleeh/ecorche), CC BY-SA 4.0. Based on
  BodyParts3D, © The Database Center for Life Science, CC BY 4.0, and Z-Anatomy
  by Gauthier Kervyn, CC BY-SA 4.0.
- Changes made: projected to two flat views, reduced to outlines, grouped into
  the 20 muscle regions and, for seven of them, into parts; hands and feet reduced to a silhouette; the abs are
  divided at their three tendon bands; small patches of tendon inside a muscle
  are merged into it.

### How the muscles are taken from the model

The model has one object for every anatomical structure, 634 in all: each
head of the triceps, each part of the trapezius, each bone. Two scripts in
`tools/body/` turn it into the figures.

1. **`bake.py`** runs in Blender. It renders the model from the front and
   from the back with every object in its own flat colour, so a pixel says
   which structure is in front at that place. It renders the same views with
   the model's tissue colours, which tell muscle belly from tendon, and in
   plain white under soft light, for the shading. Two extra passes hide what
   covers the abs and the lower back.
2. **`trace.py`** reads the colour of each pixel back into the name of its
   structure. `REGIONS` in that file matches structure names to the page's 19
   muscles; a structure that matches none is drawn as the rest of the body. The
   visible area of every matched structure is traced as one outline and
   written to `body.js`, with the shading images beside it in `img/`.

A muscle is therefore several outlines, one per structure and side. For the
line the page draws round a selected muscle, `trace.py` also writes one
overall outline per muscle and per part: all of its structures taken together,
with the seams and the narrow gaps between them closed. Having one outline per
structure is what lets a muscle be shown in parts: `PARTS` in `trace.py` names, for the
muscles that have parts, which structures make up which part, and each outline
of such a muscle carries its part in `body.js`. A part should be visible in
one of the two views, or it cannot be pointed at; a hidden structure is
counted with its neighbour. Where the model has one structure for what the
page shows as two parts, `CUTS` in `trace.py` divides it by a curve:
the mid / lower chest is the only such muscle.

- **Where the model is.** The model (`ecorche.glb`, `ecorche.structures.json`,
  from github.com/Charleeh/ecorche) is kept in `tools/body/model/`, and the
  renders of the last run of `bake.py` in `tools/body/out/`. Neither is in the
  repository; on another computer, fetch the model and run `bake.py` once.
- **To change which structures make up a muscle or a part**, edit `REGIONS` or
  `PARTS` and trace again from the kept renders, without Blender:
  `python3 trace.py out model/ecorche.structures.json ../../body.js` in
  `tools/body/`. This gives the same `body.js` as before for everything that
  was not changed. It needs Python with numpy, scipy, scikit-image and Pillow.
- **To render again**, for another pose or another model, follow the steps at
  the top of `bake.py`. That needs Blender.
- **To see what the model has for a muscle**, look for its name in
  `tools/body/out/objects.json`, which lists every object by name.

## Not built yet

- Adding an exercise of your own to the library on the page (the library is in `data.js`).
- Balance ratios such as push vs pull or quads vs hamstrings.
- Comparing two programs side by side.
- Load by weight, reps or effort; only sets are counted.
