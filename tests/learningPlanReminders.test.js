import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_REMINDER_MINUTES_BEFORE,
  getPendingLearningPlanReminders,
  getSessionReminderDate,
  markLearningPlanReminderSent,
} from "../src/utils/learningPlanReminders.js";

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

function createSession(overrides = {}) {
  return {
    id: "session-1",
    courseTitle: "Lập trình React",
    scheduledFor: "2026-12-01",
    scheduledTime: "10:00",
    completed: false,
    ...overrides,
  };
}

test("returns only pending sessions inside the 15-minute reminder window", () => {
  const sessions = [
    createSession(),
    createSession({ id: "too-early", scheduledTime: "10:16" }),
    createSession({ id: "already-started", scheduledTime: "09:44" }),
    createSession({ id: "completed", completed: true }),
    createSession({ id: "other-day", scheduledFor: "2026-12-02" }),
  ];

  assert.equal(DEFAULT_REMINDER_MINUTES_BEFORE, 15);
  assert.deepEqual(
    getPendingLearningPlanReminders(
      createStorage(),
      "student-1",
      sessions,
      new Date(2026, 11, 1, 9, 45),
    ).map(({ sessionId }) => sessionId),
    ["session-1"],
  );
});

test("does not repeat a reminder and allows a changed schedule to remind again", () => {
  const storage = createStorage();
  const session = createSession();
  const now = new Date(2026, 11, 1, 9, 50);
  const [reminder] = getPendingLearningPlanReminders(
    storage,
    "student-1",
    [session],
    now,
  );

  markLearningPlanReminderSent(storage, "student-1", reminder, now);
  assert.deepEqual(
    getPendingLearningPlanReminders(
      storage,
      "student-1",
      [session],
      new Date(2026, 11, 1, 9, 55),
    ),
    [],
  );
  assert.equal(
    getPendingLearningPlanReminders(
      storage,
      "student-1",
      [{ ...session, scheduledTime: "10:15" }],
      new Date(2026, 11, 1, 10, 0),
    ).length,
    1,
  );
  assert.equal(
    getPendingLearningPlanReminders(
      storage,
      "student-2",
      [session],
      now,
    ).length,
    1,
  );
});

test("treats a session as overdue only after its scheduled start time", async () => {
  const { isLearningPlanSessionOverdue } = await import(
    "../src/utils/learningPlan.js"
  );
  const session = createSession();

  assert.equal(
    isLearningPlanSessionOverdue(session, new Date(2026, 11, 1, 9, 59)),
    false,
  );
  assert.equal(
    isLearningPlanSessionOverdue(session, new Date(2026, 11, 1, 10, 0)),
    false,
  );
  assert.equal(
    isLearningPlanSessionOverdue(session, new Date(2026, 11, 1, 10, 1)),
    true,
  );
  assert.equal(
    isLearningPlanSessionOverdue(
      { ...session, completed: true },
      new Date(2026, 11, 1, 10, 1),
    ),
    false,
  );
});

test("uses the legacy default time and ignores invalid session dates", () => {
  const reminders = getPendingLearningPlanReminders(
    createStorage(),
    "student-1",
    [
      createSession({ scheduledTime: undefined }),
      createSession({ id: "bad-date", scheduledFor: "2026-02-30" }),
      createSession({ id: "bad-time", scheduledTime: "25:00" }),
    ],
    new Date(2026, 11, 1, 8, 50),
  );

  assert.equal(reminders.length, 1);
  assert.equal(reminders[0].scheduledTime, "09:00");
  assert.equal(
    getSessionReminderDate({ scheduledFor: "2026-12-01", scheduledTime: "09:30" }),
    "09:30",
  );
});

test("surfaces corrupted reminder history and rejects invalid lead times", () => {
  const storage = createStorage();
  storage.setItem("lms:learning-plan-reminders:student-1", "{invalid");

  assert.throws(
    () =>
      getPendingLearningPlanReminders(
        storage,
        "student-1",
        [],
        new Date(),
      ),
    /không hợp lệ/,
  );
  assert.throws(
    () =>
      getPendingLearningPlanReminders(
        createStorage(),
        "student-1",
        [],
        new Date(),
        -1,
      ),
    /không hợp lệ/,
  );
});
