-- Durations written before src/quiz/session-duration.ts counted a tab left
-- open as work: a 60-minute paper read 274 minutes, a ten-question test seven
-- days. This applies the same rule once to the sessions already completed.
--
-- A timed session cannot last longer than its clock. An untimed one is added
-- up from answer to answer, each step capped at ten minutes. Duels are left
-- alone: there, time decides the winner. Durations only ever go down, and
-- running this again changes nothing.

CREATE TEMPORARY TABLE "worked_time" ON COMMIT DROP AS
SELECT s."id", s."userId", s."durationSeconds" AS "was", w."seconds" AS "now"
FROM "quiz_sessions" s
CROSS JOIN LATERAL (
  SELECT CASE
    WHEN s."timerEnabled" THEN
      EXTRACT(EPOCH FROM (LEAST(s."completedAt", s."expiresAt") - s."startedAt"))::int
    ELSE (
      SELECT FLOOR(SUM(LEAST(EXTRACT(EPOCH FROM (step."at" - step."before")), 600)))::int
      FROM (
        SELECT m."at", LAG(m."at") OVER (ORDER BY m."at") AS "before"
        FROM (
          SELECT s."startedAt" AS "at"
          UNION ALL SELECT s."completedAt"
          UNION ALL
          SELECT a."answeredAt"
          FROM "question_attempts" a
          WHERE a."quizSessionId" = s."id"
            AND a."answeredAt" > s."startedAt" AND a."answeredAt" < s."completedAt"
        ) m
      ) step
      WHERE step."before" IS NOT NULL
    )
  END AS "seconds"
) w
WHERE s."status" = 'COMPLETED'
  AND s."duelId" IS NULL
  AND s."completedAt" IS NOT NULL
  AND w."seconds" >= 0
  AND w."seconds" < s."durationSeconds";

UPDATE "statistics" AS st
SET "totalLearningTimeSeconds" = GREATEST(0, st."totalLearningTimeSeconds" - extra."seconds")
FROM (
  SELECT "userId", SUM("was" - "now")::int AS "seconds"
  FROM "worked_time" GROUP BY "userId"
) AS extra
JOIN "users" u ON u."id" = extra."userId" AND u."role" <> 'TEACHER'
WHERE st."userId" = extra."userId";

UPDATE "quiz_sessions" AS s
SET "durationSeconds" = w."now"
FROM "worked_time" w
WHERE s."id" = w."id";
