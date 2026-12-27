# User Settings

**Document Version:** 1.0  
**Status:** Draft  
**Last Updated:** July 2026

---

# 1. Purpose

The UserSettings entity stores user-specific preferences that personalize the learning experience.

It contains application settings only and is independent of authentication, profile information, and learning progress.

---

# 2. Responsibilities

The UserSettings entity is responsible for:

- storing application preferences;
- personalizing the user experience;
- controlling interface behavior;
- supporting future settings without modifying the User entity.

The entity contains no authentication or statistics data.

---

# 3. Relationships

UserSettings:

- belong to exactly one User;
- are loaded whenever the user signs in;
- influence the application's presentation layer.

Relationship summary:

User (1)

↓

UserSettings (1)

---

# 4. Attributes

| Field | Type | Required | Description |
|---------|----------|----------|------------------------------|
| id | UUID | Yes | Unique identifier |
| userId | UUID | Yes | Owner of the settings |
| language | Enum | Yes | Content locale. Defaults to `UKRAINIAN`; not surfaced in the interface — see §8 |
| theme | Enum | Yes | Preferred visual theme |
| publicProfileEnabled | Boolean | Yes | Controls whether the Public Profile is visible to other users |
| assignmentEmailsEnabled | Boolean | Yes | Email about new homework and approaching deadlines (decision 25). Default on: a deadline nobody is told about is a missed deadline |
| mistakeEmailsEnabled | Boolean | Yes | The afternoon «mistakes are waiting» email (decision 48). Default off: nobody else waits on these mistakes, so the learner asks for it — in settings or from the offer under a result with mistakes on the ladder |
| shareSelfStudyWithTutors | Boolean | Yes | Whether tutors of the learner's groups see a **summary** of their own practice — never individual sessions (decisions 04 and 16). Default on, disclosed when the learner joins a group and switched off under «Що бачить репетитор» in settings; the summary covers all practice in the group's subject, earlier than joining included, and a tutor is told when it is off |
| createdAt | DateTime | Yes | Creation timestamp |
| updatedAt | DateTime | Yes | Last update timestamp |

---

# 5. MVP Settings

The MVP includes:

### Language

Supported values:

- Ukrainian (default)
- English

Stored but not editable through the interface. See §8.

### Theme

Supported values:

- Dark

### Privacy

publicProfileEnabled:

- Boolean;
- defaults to true.

The architecture should support additional options in future versions.

---

# 6. Business Rules

UserSettings:

- belong to exactly one User;
- are automatically created during registration;
- may be updated by the user;
- contain application preferences only.

Every user always has one UserSettings record.

---

# 7. Validation Rules

The system validates:

- language is supported;
- theme is supported;
- referenced User exists.

Invalid settings cannot be saved.

---

# 8. Localization

**The `language` field does not change what the user sees.** The interface is
Ukrainian throughout and its text is not translated at runtime; see
`docs/01-prd/localization.md`.

What the field still does:

- it is the fallback locale for content requests that omit a `locale` query
  parameter, or that send one naming an unsupported language;
- it is readable and writable through `GET`/`PATCH /users/me/settings`.

Because all four content translation tables are empty, every locale resolves
to the same base row, so changing this value has no visible effect today. It
is retained so that content localization can be switched on without a schema
change.

Registration stores `UKRAINIAN` when the request omits a preference, and the
column default matches.

---

# 9. Themes

The MVP supports:

- Dark Theme

Future versions may include:

- Light Theme
- System Theme
- Custom Themes

---

# 10. Future Improvements

Possible future settings include:

- Notification Preferences
- Privacy Settings
- Accessibility Options
- Sound Effects
- Animation Level
- Font Size
- High Contrast Mode
- Reading Preferences

These features are outside the MVP.

---

# 11. Constraints

The UserSettings entity:

- contains no authentication data;
- contains no profile information;
- contains no learning statistics;
- contains no XP information.

Its purpose is solely to personalize the application.

---

# 12. Non-Functional Requirements

The UserSettings entity should:

- remain lightweight;
- load quickly during authentication;
- support future personalization features;
- remain independent of presentation logic.

---

# 13. Success Criteria

The UserSettings entity is considered successful if it:

- stores user preferences reliably;
- personalizes the application experience;
- supports localization and theming;
- remains extensible for future settings;
- integrates seamlessly with the User entity.