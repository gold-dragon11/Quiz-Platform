# Quiz Session

**Document Version:** 1.0  
**Status:** Draft  
**Last Updated:** July 2026

---

# 1. Purpose

The QuizSession entity represents a single quiz attempt performed by a user.

It records the complete lifecycle of a quiz, from generation to completion, and serves as the primary source of historical learning data.

Every completed quiz creates exactly one QuizSession.

---

# 2. Responsibilities

The QuizSession entity is responsible for:

- tracking a quiz attempt;
- storing session metadata;
- linking questions and user answers;
- producing a Result;
- serving as the basis for statistics and XP.

The QuizSession does not calculate scores or XP itself.

---

# 3. Relationships

A QuizSession:

- belongs to exactly one User;
- may optionally reference the Quiz used to generate it;
- contains multiple QuestionAttempts;
- produces exactly one Result;
- contributes to Statistics;
- generates one XPTransaction after successful completion.

Relationship summary:

User (1)

↓

QuizSession (N) ── optional reference ──> Quiz (0..1)

↓

QuestionAttempt (N)

↓

Result (1)

↓

XPTransaction (1)

---

# 4. Attributes

| Field | Type | Required | Description |
|---------|----------|----------|------------------------------|
| id | UUID | Yes | Unique identifier |
| userId | UUID | Yes | Owner of the session |
| quizId | UUID | No | Optional reference to the Quiz used to generate this session |
| subjectId | UUID | Yes | Selected subject |
| topicId | UUID | No | Selected topic (optional) |
| mode | Enum | Yes | Quiz mode |
| timerEnabled | Boolean | Yes | Timer state |
| questionCount | Integer | Yes | Number of generated questions |
| status | Enum | Yes | Session status |
| startedAt | DateTime | Yes | Quiz start time |
| expiresAt | DateTime | No | Timer deadline; set at creation when the timer is enabled (60s × questionCount), null otherwise |
| completedAt | DateTime | No | Quiz completion time |
| durationSeconds | Integer | No | Time worked, computed by the server at completion: up to the deadline when there is a timer; otherwise the gaps between answers added up, each counted as ten minutes at most, so a test left open overnight is not a night of work. A duel keeps its wall time, which decides the winner |
| nmtBlock | String | No | Slug of the joint NMT block a mock sitting belongs to (docs/02-domain/nmt-paper.md §8); null otherwise |
| createdAt | DateTime | Yes | Creation timestamp |

The fixed question set is captured at creation in a dedicated `QuizSessionQuestion` snapshot (one row per question, with its position). The snapshot stores question ids and order only — question content stays in the question rows, which persist through soft deletion, preserving historical accuracy.

---

# 5. Quiz Modes

Supported quiz modes:

- Subject Quiz
- Random Quiz

Future versions may introduce:

- Daily Challenge
- Practice Quiz
- Mock Exam
- Custom Quiz

The architecture should support additional quiz modes without redesign.

---

# 6. Session Lifecycle

A QuizSession progresses through the following states:

Active

↓

Completed

or

Abandoned

Sessions are created directly as **Active** in a single transaction; the `Draft` status is reserved for future asynchronous generation and is not persisted in the MVP. Only one Active session may exist per user at a time. A session becomes **Completed** when the user submits it, finishes early, or its timer expires — an expired timer completes the session on the next access or at the next hourly sweep, whichever comes first. An untimed session becomes **Abandoned** when no answer has been saved in it for seven days (§11). Only completed sessions generate Results and XP.

---

# 7. Business Rules

A QuizSession:

- belongs to one User;
- contains at least one QuestionAttempt;
- may only be completed once;
- becomes immutable after completion.

Historical sessions must never be modified.

---

# 8. Question Snapshot

At the start of a session, the selected questions are fixed.

Subsequent edits to the Question Bank must not affect completed sessions.

Historical accuracy is mandatory.

---

# 9. Timer

A QuizSession may be created with:

- Timer Enabled
- Timer Disabled

The timer configuration remains fixed throughout the session.

---

# 10. Completion

A QuizSession is completed when:

- the user submits the quiz;
- the timer expires;
- the user finishes early.

Completion immediately triggers result calculation.

---

# 11. Cancellation

A session is never cancelled by its owner; the one way it ends unfinished is
abandonment (docs/00-overview/teacher-side-decisions.md decision 23).

The hourly sweep (docs/08-development/deployment.md §17.7) marks an Active,
untimed session **Abandoned** when it was started more than seven days ago and
no answer has been saved in it for seven days. Idleness is measured from the
last saved answer, not from the start, so homework worked through a little each
day is never closed under someone still doing it.

Abandoned sessions:

- do not award XP;
- do not generate Results, statistics or review-ladder changes;
- do not appear in learning history, which lists completed sessions only;
- free the slot, so the owner can start a new session;
- keep their snapshot and saved answers — nothing is deleted.

A timed session is never abandoned: its clock ends it, and it is completed and
scored instead (§6).

---

# 12. Historical Integrity

Completed QuizSessions are immutable.

Historical records must remain valid even if:

- questions change;
- answer options change;
- topics change.

Historical consistency takes precedence over current content.

---

# 13. Validation Rules

Before a QuizSession starts, the system validates:

- User exists;
- Subject exists;
- if a Quiz is referenced, it exists, is published, and its Subject/Topic match the session's Subject/Topic;
- sufficient questions are available;
- selected mode is valid.

Invalid sessions cannot be created.

---

# 14. Future Improvements

Potential future enhancements include:

- Session Resume
- Pause Functionality
- Offline Sessions
- Shared Sessions
- Multiplayer Quizzes
- AI-generated Quiz Sessions

These features are outside the scope of the MVP.

---

# 15. Constraints

The QuizSession entity:

- stores no question content directly;
- contains no scoring logic;
- contains no XP calculation logic;
- delegates business calculations to dedicated services.

It serves as the central historical record of a learning session.

---

# 16. Non-Functional Requirements

The QuizSession entity should:

- support efficient querying;
- remain immutable after completion;
- scale to millions of sessions;
- preserve historical integrity.

---

# 17. Success Criteria

The QuizSession entity is considered successful if it:

- accurately records every quiz attempt;
- supports all quiz modes;
- maintains historical consistency;
- integrates seamlessly with Results, Statistics, and XP;
- serves as the primary source of learning history.