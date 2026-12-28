# Teacher Side — Decision Register

**Document Version:** 1.0  
**Status:** Accepted  
**Last Updated:** September 2026

---

# 1. Purpose

The teacher side introduces three concepts to a product that had none of them:
group, assignment, and subscription. Twenty-eight decisions shaped it, and this
register is where each one lives together with the reason it was taken and the
alternative that lost.

It exists so that the question "why is it like this?" has an answer that does
not depend on anyone's memory. Schema comments and service code refer to these
by number.

---

# 2. The bet everything rests on

**The teacher is the customer and the channel. The student is the user and the
base.**

A student prepares for the exam once, pays for four to six months and
disappears. A teacher works with fifteen to thirty students, returns every
September with a new group, and brings those students in themselves.

Three consequences follow, and most of the register is downstream of them:

- the invoice goes to the teacher, and the student side stays free permanently;
- the product must work completely without any teacher, because that is where
  the students come from;
- nothing a teacher stops paying for may punish a student.

---

# 3. Roles and student data

| # | Decision | Taken | Rejected |
|---|----------|-------|----------|
| 01 | Student in several groups at once | Yes | One group per student — simpler column, contradicts reality: a school-leaver has separate tutors for maths and English |
| 02 | When a student leaves a group | Archive stays with the teacher, current activity disappears | Total erasure (teacher loses evidence of their own work); total retention (impossible to answer a parent honestly) |
| 03 | "Active student" for billing | Anyone set at least one assignment that calendar month | Everyone in the groups — a teacher would pay for people who vanished in September and read it as a swindle |
| 04 | Teacher sees a student's self-study | Aggregate yes, individual sessions never | Full access — part of the teenagers would simply open a second account |

Decision 02 is the one with the widest blast radius. It turns every permission
check into a question about time: not *is this student in my group* but *were
they in my group when this data was created*. See §3 of
[`docs/06-backend/teacher-access.md`](../06-backend/teacher-access.md) once that
document exists; until then, [`docs/02-domain/group.md`](../02-domain/group.md)
carries the rule.

---

# 4. Groups

| # | Decision | Taken | Rejected |
|---|----------|-------|----------|
| 05 | Group scope | One group, one subject | Mixed group — friendlier to a school teacher, but "64 % accuracy" across four subjects means nothing |
| 06 | Owners per group | Exactly one | Co-teachers — a third permission level in every check for a rare case |
| 07 | Joining | Permanent code, regenerable | One-shot invitations (twenty of them instead of one chat message); expiring code (a background job for a small gain) |
| 08 | Group size | Unlimited; the tariff counts separately | Hard cap by tier — a teacher hits a wall mid-lesson |

---

# 5. Assignments

| # | Decision | Taken | Rejected |
|---|----------|-------|----------|
| 09 | Recipients | Whole group or selected students | Group only — teachers would create one-student groups to get around it |
| 10 | Attempts | Teacher configures; one by default | Always one (kills "redo until it works"); unlimited with best score (teacher cannot tell knowledge from persistence) |
| 11 | After the deadline | Submission allowed, marked late | Hard close — an ill student loses both the material and the marks |
| 12 | Editing after issue | Deadline and description only | Anything until someone starts — a state that can change between opening the form and saving it |

The question set and the recipient list are both frozen at the moment of issue.
A side effect worth knowing: issued assignments are immune to later edits of the
question bank, including the retitling that used to create duplicates on seed.
The matching downside is in §9.

---

# 6. Sessions and data

| # | Decision | Taken | Rejected |
|---|----------|-------|----------|
| 13 | Concurrent sessions | One assignment session **per subject**, plus one self-study session | One overall (a student with homework in two subjects has to abandon one); unlimited (the dashboard's "continue" becomes a list of litter) |
| 14 | XP for homework | Same as for self-study | More for homework (devalues the self-study that keeps a student between lessons); none (a student who only does what is set sees no progress at all) |
| 15 | Repeating a question | Not shown if seen in the last 30 days | Until the topic is exhausted (second pass runs in the same order); within one session only (duels become a memory test) |
| 16 | Privacy toggle | One for all groups | Per group — a settings screen a teenager will never open |

Rule 13 is stated per subject rather than as "four", so a fifth subject changes
nothing. Rule 15 needs an explicit fallback: when a topic has fewer unseen
questions than requested, the longest-unseen ones are drawn, so selection can
never dead-end — which matters at roughly 41 questions per topic.

---

# 7. Roles and subscription

| # | Decision | Taken | Rejected |
|---|----------|-------|----------|
| 17 | Teacher role | Separate account type | Flag or mode switch — every screen would have to know which role you are in right now |
| 18 | Who may teach | Anyone, no verification | Manual approval (daily work, and a brake); subscription first (kills the trial) |
| 19 | Pricing | Steps by student count | Per active student (unpredictability unsettles more than price); one flat price (a teacher with three students pays like one with thirty and never arrives) |
| 20 | Exceeding a tier mid-month | Allowed; charged from the next cycle | Blocking — student №11 is left without homework and the product looks guilty |
| 30 | Question bank keys once anybody may teach | Keep the bank's answers and explanations visible to every teacher account | Keys only for questions the teacher has set (a tutor could not check a key before issuing it); admin-approved teachers (contradicts decision 18) |

The choice is made at registration, as two tabs over the same form — a
student's account by default, a teacher's when chosen or when the link carries
`?as=teacher`. It is not offered again in settings: only an administrator
changes a role afterwards, because switching would have to decide what happens
to a teacher's groups or a student's memberships.

Decision 30 is a risk taken knowingly, not an oversight. Registration lets
anybody choose the teacher role, and the teacher bank shows every published
question with its key and explanation — so a student can open a second account
and read keys before a homework, a duel or a mock exam. It is accepted because
the same keys and explanations already reach every student in the review after
any test, so hiding the bank would cost honest tutors far more than it would
cost a determined student. Revisit it if homework ever carries marks that
matter outside the platform.

Decision 17 costs something: a university student who both studies and tutors
needs two accounts. It is reversible — membership already points at a user, so
letting a teacher account join groups later needs no migration.

---

# 8. Competition and technical

| # | Decision | Taken | Rejected |
|---|----------|-------|----------|
| 21 | Duel in the data model | A session of a special type | A separate entity — would duplicate scoring, exposure history and XP, and the two paths would drift |
| 22 | Live duel synchronisation | WebSocket | Polling — noticeable lag against a 20-second timer |
| 23 | Abandoned sessions | Auto-close after 7 days, not counted | 24 hours (a Friday start lost by Sunday); never (a slot occupied forever) |
| 24 | Translation tables | Frozen — kept, not developed | Removal (a migration with no benefit); a second language (doubles work on every screen for something Ukrainian НМТ does not need) |
| 25 | Notifications | Email only | In-app only (seen only by whoever already came back); both (a queue, per-event settings and a screen — a much bigger start) |
| 26 | Group ranking | Computed on read | Stored and recalculated — a background job and a new class of "the ranking is stuck" bugs, for tens of rows |
| 27 | Student who joins after an assignment was issued | Does not receive it | A live recipient list — friendlier, but it breaks decision 02 |
| 28 | Mock exam | Its own session type | A preset — nothing new in the schema, but mock history gets lost among ordinary tests |
| 29 | Mock exam and the teacher | A teacher may sit one, without XP or the review ladder, and set one as homework: the group subject's paper, one variant drawn at issue, sat on the paper's clock and scored by its table | Hidden from teachers (they would set a paper they had never seen); a fresh variant per student (scores in one group stop being comparable); untimed homework (the clock is the exam) |
| 31 | Live duel state | In the memory of the one API process; every answer written through the engine as it arrives; sessions carry an expiry so a restart loses the game, not the data | Redis (a second service to run for one instance); the database as the game loop (a query on every tick) |
| 32 | Live duel questions | Only those whose estimated time fits the chosen seconds; passages never | Any question of the topic (a matching task in 10 seconds is a coin toss, not a contest) |
| 33 | Answer in a live duel | The first one stands | Changeable until the deadline — speed stops meaning anything |
| 34 | Random live opponent | A queue per subject, seconds and count; no topic; no confirmation after a match | Topic in the key (the queue splits into pieces too small to pair); an accept step (pairs lost to one slow click) |
| 35 | Light theme | A `data-theme` attribute on `<html>` and one block of token overrides; kept in the browser (`localStorage`), never on the account; dark stays the default and the landing stays dark | A per-account setting (the same person wants different answers on a phone at noon and a laptop at night); following the OS by default (the platform's own look would never be seen first); a light landing (its backdrop and curves were drawn for a dark page) |
| 36 | Where the session lives | A host-only, HttpOnly, SameSite=Lax cookie, rotated on every refresh, seven days sliding | `sessionStorage` (the session died with the tab, which is what people were complaining about); `localStorage` (it survives, but any XSS then reads a week-long credential); a CSRF token beside the cookie (SameSite=Lax already blocks the cross-site POST, and the access token is unreadable cross-origin anyway); a «remember me» checkbox (on a phone the answer is always yes, so it only adds a decision nobody wants to make); a `Domain` attribute on the parent domain (measured as unnecessary — Lax already crosses subdomains for our own requests — and it would spread the cookie further than it needs to go) |
| 37 | Installable app | A PWA: manifest, service worker, icons — `prompt` updates, the API never cached | A React Native app (an interface written twice for a project with no users yet); a TWA in Play Market (a month of calendar time, twelve testers for fourteen days, and it needs this PWA underneath it anyway); `autoUpdate` (swaps the build under a reader who is mid-question on a clock); caching API responses for offline reading (a cached answer sheet outlives the session and is readable by whoever picks the phone up next) |
| 38 | How the owner learns anything | Telegram: a registration and a confirmation as they happen, a digest each morning, silence on a quiet day | Email to self (spends the quota meant for learners' verification letters, and arrives among everything else); a dashboard alone (has to be visited, and gets visited twice); a third-party product analytics tool (empty graphs until there are users, a heavy script, and tracking minors into somebody else's system); a daily message even when nothing happened (trains you to stop reading the ones that say something) |
| 39 | Where the owner's numbers live | The admin panel's first tab, over the tables the product already fills | A third-party analytics product (empty graphs until there are users, a heavy script, and tracking minors into somebody else's system); an events table first (it answers only acquisition and retention — everything after registration is already in the schema); a separate dashboard app (one more thing to deploy and guard, for a page one person opens) |
| 40 | How the landing shows the product | Scenes drawn in CSS 3D with the product's real text on their faces, played by the scroll: pinned on a wide screen, held under the bar on a phone with its own staging, still with reduced motion | A WebGL scene (text turns into texture, and a library the size of the page to draw rectangles); the same drawing scaled down for phones (the object a third of the frame, the text unreadable); a live test sat in the hero (one demo standing in for four mechanisms the page never mentioned) |
| 41 | The look of the product | The Loom system from the Hallmark catalogue, adapted: ecru paper, a warm ink, one indigo, Playfair Display over Hanken Grotesk, square and flat; light is the default and dark is the same tokens re-derived (this replaces the default in 35, not its mechanism); the rules held in `design.md` | Keeping the violet-on-black (Tailwind's own violet-600, the most recognisable generated look); the Wayfind theme (exact for an answer sheet, but monospace throughout and far from both references); a fresh palette per screen (the app would stop reading as one product) |
| 42 | How the landing shows the product | Hallmark's Feature Stack in the Loom system: a masthead, the exam's own sheets in the hero, four captured screens pinned beside their head, each mechanism in the form its facts take (a scale of days, a specification, status rows, a table), three motion primitives; it follows the reader's theme (this replaces 40) | Keeping the CSS 3D scenes (drawn interface standing in for a product that runs, and the dark ground they needed); a carousel of screenshots (motion the reader cannot pace); a long scroll-scrubbed story (a second scroll pattern on one page) |
| 43 | How the app reads after the restyle | Copy without dashes (a comma, a colon, a full stop or a word; an empty figure says «немає», a missing name «без імені»); a result opens on its own h1; the review lists every question but opens only the mistakes; the dashboard is a queue in three columns (kind, the thing, when it is owed); a predefined avatar shows the initial, since no picture is shipped behind its path | Typographic dashes kept as Ukrainian convention (gate 19 reads them as the generated tell they have become); a filter «тільки помилки» above the review (a control to learn for what disclosure already does, and the right answers hidden from anyone who wants them); figures added to the dashboard (the statistics page already shows them, and the dashboard answers only what to do now); drawing six avatars (an illustration set for a picker the app does not have) |
| 44 | When sign-in stops answering | Failed attempts only, cleared by a correct password or a reset: five in fifteen minutes lock that address out of that account for fifteen minutes; fifty in an hour from every address lock the account for the hour and message the owner; the demo accounts have no account lock (docs/06-backend/security.md §12) | Ten requests a minute per email, the old limit (anybody could lock a person or the public demo out with ten wrong passwords); per email and address alone (a botnet gets five tries per address, unbounded); a CAPTCHA after a few failures (a third-party script on the sign-in page of a product for minors); counts in the database (a write on every failed login, for a single instance that loses nothing by forgetting) |
| 45 | Duels while every teacher account reads the keys | Duels stay as they are: no XP, no rating, no leaderboard, an opponent the player chose, and teachers cannot play; a student who looks a key up in a teacher account spoils only their own game. A rating or a leaderboard, if it ever comes, needs a duel-only pool of questions the teacher bank does not show | Hiding keys from teachers (decision 30 still holds: honest tutors need them, and every student sees them in the review); dropping search by stem from the teacher bank (slows a cheat by a minute, costs every tutor every day); a duel-only pool now (half the bank withheld from homework for a game with nothing at stake) |
| 46 | What shows a learner their progress | Topics mastered per subject (the last ten answers in a topic at least 80% right and none of its questions on the mistake ladder), mistakes fixed for good, and the mock paper's 100–200 score per subject; XP and the level are no longer awarded or shown, and the rows already written are kept as history (docs/04-api/statistics.md §7) | Keeping XP as accuracy-per-quiz (a five-question test at 100% outearned a mock paper at 80%, so it paid for the wrong habit, and the level unlocked nothing); reworking XP to pay per right answer, per fixed mistake and per mock (a better game, still a game beside the real goal, and a level still needs a meaning); hiding XP and changing nothing (moves the problem out of sight) |
| 47 | What deleting an account removes | Everything that names the person: email and username become unique placeholders (so both are free to register again), the name becomes «Видалений користувач», the bio, password hash, avatar, chosen subjects and sessions go; the row and the learning history stay, attached to nobody (docs/04-api/users.md §7). Accounts deleted earlier were anonymised by a migration | Status only, everything kept and the email reserved for good (the old rule: a deleted account was still a record of who it was, which the privacy policy could not honestly call deletion, and the person could never come back with their own address); removing every row (a teacher's group and a duel opponent lose history that is theirs too, and half the tables would need their foreign keys reworked); keeping the username reserved (a shared link to the old public profile could later open a stranger's, but the username is the most identifying field the account has) |
| 48 | The one nudge from outside | An email «N помилок чекають повторення», off until the learner asks for it (in settings, or one click under a result with mistakes on the ladder); sent by the hourly sweep in the first run after 16:00 Kyiv time and not after 21:00, only when mistakes are due, the learner has not started a test that day, and twenty hours have passed since the last one; at most sixty a day so sign-up and password mail always fit the provider's free quota; a link at its foot turns it off without signing in (docs/04-api/users.md §11) | On by default (mail nobody asked for is mail that trains the reader to ignore the sender, and the spam folder then takes the homework mail too); every day regardless of activity (reminds the learner who already came); a streak or a count of days missed (pressure, and a broken streak is a reason to quit); web push (no iPhone support outside an installed app, and a permission prompt on the first visit) |
| 49 | How long until the exam | A countdown in days and hours to 00:00 Kyiv on the first day of the NMT main session, shown after the date on the dashboard, on the statistics page and on the landing page, refreshed every minute; the date is entered by an administrator with a required link to the official order, nothing is shown until it is, and the countdown disappears when the session begins (docs/04-api/admin.md §21) | A date written into the code (the calendar is published each year by order, and a wrong date on the first screen is a claim the product cannot stand behind); counting to the learner's own test day (each participant gets theirs in the invitation, and the product does not know it); seconds on a ticking clock (the look of a sale banner, months before the exam); the additional session too (two countdowns, and the main one is the one everyone prepares for); a suggested pace of topics per week (deferred until the retention numbers are in) |
| 50 | What the app calls the teaching side | «Репетитор» everywhere a learner, a tutor or a visitor reads it, the admin panel included. Registration alone says «Я вчитель або репетитор», so that a school teacher finds their own word there. The code keeps `TEACHER` | Вчитель, викладач and репетитор by turns, as it was — three words for one role read as three roles |

---

# 9. Known costs of these decisions

**A frozen assignment keeps a broken question.** The snapshot protects against
edits to the bank — including corrections. If a question is found to be wrong
and fixed, already-issued assignments keep the old version. Mitigation: allow a
reported question to be removed from an open assignment, with the score
recomputed.

**Time-bounded permissions are easy to get wrong.** A mistake in that check does
not crash and is invisible in the interface — it simply shows someone else's
data. Every rule needs its own test, including the negative one.

**Bank depth against the 30-day rule.** Forty-one questions per topic and a
ten-question test means a topic is exhausted in four sessions. The fallback
keeps selection working, but the real fix is depth: 100–150 questions in the top
twenty topics.

---

# 10. Still open

These are deliberately unresolved and must not be guessed at in code:

- the default value of the privacy toggle from decision 16;
- concrete prices for the tiers in decision 19;
- the official scale for converting mock-exam scores in subjects that do not
  yet have an NMT paper (mathematics uses the published 2026 table —
  docs/02-domain/nmt-paper.md §7);
- parental consent and the retention period for the data of minors;
- whether teachers may ever contribute their own questions (not in v1 — mixing
  authored and third-party content destroys the bank's provable originality).
