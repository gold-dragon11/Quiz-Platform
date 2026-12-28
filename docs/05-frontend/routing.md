# Frontend Routing

**Document Version:** 1.0  
**Status:** Draft  
**Last Updated:** July 2026

---

# 1. Purpose

This document defines the routing architecture of the Quiz Platform frontend.

The routing system is responsible for navigation, access control, layout selection, and route organization.

Routing is implemented using React Router.

---

# 2. Design Principles

The routing system follows these principles:

- Feature-oriented organization
- Predictable URL structure
- Protected routes
- Lazy-loaded pages
- Consistent layouts

Every route should have a single responsibility.

---

# 3. Routing Overview

The application is divided into three route groups:

- Public Routes
- Authenticated Routes
- Administrator Routes

Each group uses appropriate access control.

---

# 4. Public Routes

Public pages are accessible without authentication.

| Route | Purpose |
|---------|---------|
| `/` | Landing page |
| `/login` | User login |
| `/register` | Account registration |
| `/forgot-password` | Password recovery |
| `/reset-password` | Password reset |
| `/verify-email` | Email verification |
| `/u/:username` | Public profile page |
| `/privacy` | Privacy policy, open signed in or not (`features/legal`) |
| `/delete-account` | How to delete an account, including without signing in; app stores require this page |
| `/404` | Not Found page |

---

# 5. Authenticated Routes

Authenticated routes require a valid access token.

| Route | Purpose |
|---------|---------|
| `/dashboard` | User dashboard |
| `/subjects` | Subjects & topics browser (learning hub) |
| `/quiz` | Quiz selection |
| `/quiz/:sessionId` | Active quiz session |
| `/quiz/:sessionId/result` | Quiz results |
| `/mock-exam` | Mock exam: start a sitting, past attempts. Open to a teacher too (decision 29), as are the session and result screens it runs on; a teacher sees no attempt history |
| `/mistake-review` | Mistakes due today, on the spaced-repetition ladder |
| `/duels` | Duels: challenge somebody, and every duel you are in |
| `/duels/:duelId` | One duel — invitation, paper, wait, or result |
| `/groups` | The learner's groups; joining by invite code |
| `/assignments` | Homework across every group |
| `/assignments/:assignmentId` | One piece of homework — what it is, starting it, and once it is in, the mark and the way back to its review |
| `/topics/:topicId/material` | Learning material for one topic |
| `/statistics` | Learning statistics |
| `/profile` | User profile |
| `/settings` | User settings |

### Teacher routes

Gated by the `TEACHER` role, which administrators deliberately do not satisfy —
an administrator owns no groups.

| Route | Purpose |
|---------|---------|
| `/teacher/groups` | The teacher's groups; creating one |
| `/teacher/questions` | The question bank, with correct answers and explanations |
| `/teacher/groups/:groupId` | One group — invite code, roster, assignments, analytics |
| `/teacher/groups/:groupId/assignments/new` | Issuing homework |
| `/teacher/groups/:groupId/students/:studentId` | One learner inside one group |
| `/teacher/assignments/:assignmentId` | How the work went — submissions and the question breakdown |

Unauthenticated users are redirected to:

```text
/login
```

---

# 6. Administrator Routes

Administrator routes require admin permissions.

| Route | Purpose |
|---------|---------|
| `/admin` | The admin panel: one page, its section in `?tab=` (overview, subjects, topics, questions, quizzes, users) |
| `/admin/subjects`, `/admin/topics`, `/admin/quizzes`, `/admin/questions`, `/admin/questions/new`, `/admin/questions/:id/edit` | Redirect to `/admin?tab=…` for that section. They were planned before the panel existed and never had pages of their own; questions are created and edited in a modal on the questions tab |

Users without administrator permissions receive:

```text
403 Forbidden
```

---

# 7. Nested Routing

Nested routes should be used where appropriate.

Example:

```text
/admin
    ├── subjects
    ├── topics
    ├── questions
    └── settings
```

Nested layouts should avoid duplication.

---

# 8. Route Guards

The application supports multiple guard types.

## Authentication Guard

Protects authenticated routes.

---

## Guest Guard

Prevents authenticated users from accessing:

- login
- register

Authenticated users are redirected to:

```text
/dashboard
```

---

## Admin Guard

Restricts administrator routes.

Only users with administrative privileges may access protected admin pages.

---

# 9. Lazy Loading

All page-level components should be lazy loaded.

Examples:

- Dashboard
- Statistics
- Quiz
- Settings
- Admin

This reduces the initial bundle size.

---

# 10. Layouts

The application supports multiple layouts.

## Public Layout

Used for:

- login
- register
- password recovery

---

## Main Layout

Used for authenticated pages.

Contains:

- navigation;
- header;
- content area.

---

## Admin Layout

Used for administrative pages.

Contains:

- admin navigation;
- content area.

---

## The Browser Tab

Every route names its tab, «Статистика | L&S», through the second argument of
`page()` in `app/router.tsx`; the landing page alone carries the site's own
title, the same as `index.html`. A page that knows a better name, a piece of
homework, a topic or a person, gives it with `useDocumentTitle`; `PageHeader`
does that on its own from its heading, or from `tabTitle` where the heading
would not make sense in a tab.

---

# 11. Navigation

Navigation should remain predictable.

Users should always understand:

- where they are;
- how they arrived;
- how to return.

Active routes should be visually highlighted.

---

# 12. Error Pages

The router should support dedicated pages for:

- 404 Not Found
- 403 Forbidden
- 500 Internal Error (future)

These pages should follow the application's design system.

---

# 13. Scroll Behavior

Page navigation should restore scroll position appropriately.

Recommended behavior:

- new page → scroll to top;
- browser back → restore previous position.

---

# 14. Future Routes

Future features may introduce additional routes.

Examples:

- `/leaderboard`
- `/achievements`
- `/learning-materials`
- `/notifications`
- `/study-plan`

The routing structure should support future expansion without breaking existing URLs.

---

# 15. Success Criteria

The routing architecture is considered successful if it:

- provides predictable navigation;
- protects restricted pages;
- supports lazy loading;
- scales with application growth;
- remains easy to maintain.