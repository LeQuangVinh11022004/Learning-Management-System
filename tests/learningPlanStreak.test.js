import test from "node:test";
import assert from "node:assert/strict";
import {
  getLearningPlanActivityCalendar,
  getLearningPlanAchievements,
  getLearningPlanStreakSummary,
} from "../src/utils/learningPlanStreak.js";

function createPlan(completedDates) {
  return {
    sessions: completedDates.map((scheduledFor, index) => ({
      id: `session-${index}`,
      scheduledFor,
      completed: true,
    })),
  };
}

test("counts a current streak through today or yesterday, but not across a gap", () => {
  const plan = createPlan([
    "2026-11-20",
    "2026-11-21",
    "2026-11-22",
    "2026-11-24",
  ]);
  const today = new Date(2026, 10, 24, 12);

  assert.deepEqual(getLearningPlanStreakSummary(plan, today), {
    currentStreak: 1,
    longestStreak: 3,
    completedStudyDays: 4,
    nextMilestoneDays: 7,
    daysToNextMilestone: 6,
  });
  assert.equal(
    getLearningPlanStreakSummary(
      createPlan(["2026-11-23", "2026-11-24"]),
      new Date(2026, 10, 25),
    ).currentStreak,
    2,
  );
  assert.equal(
    getLearningPlanStreakSummary(plan, new Date(2026, 10, 27)).currentStreak,
    0,
  );
});

test("calculates longest streak across month and year boundaries", () => {
  const plan = createPlan([
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-05",
  ]);
  const summary = getLearningPlanStreakSummary(
    plan,
    new Date(2027, 0, 5),
  );

  assert.equal(summary.currentStreak, 1);
  assert.equal(summary.longestStreak, 4);
  assert.equal(summary.completedStudyDays, 5);
  assert.equal(summary.nextMilestoneDays, 7);
  assert.equal(summary.daysToNextMilestone, 6);
});

test("ignores uncompleted sessions and marks achieved and next milestones", () => {
  const plan = createPlan([
    "2026-11-20",
    "2026-11-21",
    "2026-11-22",
  ]);
  plan.sessions.push({
    id: "planned",
    scheduledFor: "2026-11-23",
    completed: false,
  });

  assert.deepEqual(
    getLearningPlanAchievements(plan, new Date(2026, 10, 22)),
    [
      { days: 3, earned: true, isNext: false },
      { days: 7, earned: false, isNext: true },
      { days: 14, earned: false, isNext: false },
      { days: 30, earned: false, isNext: false },
      { days: 60, earned: false, isNext: false },
      { days: 100, earned: false, isNext: false },
    ],
  );
});

test("returns zero streak and no completed study days for an empty plan", () => {
  assert.deepEqual(
    getLearningPlanStreakSummary(
      { sessions: [] },
      new Date(2026, 10, 26),
    ),
    {
      currentStreak: 0,
      longestStreak: 0,
      completedStudyDays: 0,
      nextMilestoneDays: 3,
      daysToNextMilestone: 3,
    },
  );
});

test("builds a Monday-to-Sunday activity calendar with minute intensity levels", () => {
  const plan = {
    sessions: [
      { scheduledFor: "2026-11-23", completed: true, durationMinutes: 20 },
      { scheduledFor: "2026-11-23", completed: true, durationMinutes: 20 },
      { scheduledFor: "2026-11-24", completed: true, durationMinutes: 75 },
      { scheduledFor: "2026-11-25", completed: false, durationMinutes: 60 },
      { scheduledFor: "2026-11-27", completed: true, durationMinutes: 10 },
    ],
  };
  const activity = getLearningPlanActivityCalendar(
    plan,
    new Date(2026, 10, 26, 12),
    2,
  );
  const monday = activity.days.find(({ date }) => date === "2026-11-23");
  const tuesday = activity.days.find(({ date }) => date === "2026-11-24");
  const wednesday = activity.days.find(({ date }) => date === "2026-11-25");
  const friday = activity.days.find(({ date }) => date === "2026-11-27");
  const sunday = activity.days.at(-1);

  assert.equal(activity.startDate, "2026-11-16");
  assert.equal(activity.endDate, "2026-11-29");
  assert.equal(activity.days.length, 14);
  assert.deepEqual(monday, {
    date: "2026-11-23",
    completedMinutes: 40,
    level: 2,
    isFuture: false,
  });
  assert.equal(tuesday.level, 3);
  assert.equal(wednesday.level, 0);
  assert.equal(friday.completedMinutes, 0);
  assert.equal(friday.isFuture, true);
  assert.equal(sunday.isFuture, true);
  assert.equal(activity.completedDays, 2);
  assert.equal(activity.totalCompletedMinutes, 115);
});

test("rejects invalid activity calendar ranges", () => {
  assert.throws(
    () => getLearningPlanActivityCalendar({ sessions: [] }, new Date(), 0),
    /không hợp lệ/,
  );
  assert.throws(
    () => getLearningPlanActivityCalendar({ sessions: [] }, new Date(), 53),
    /không hợp lệ/,
  );
});

test("rejects invalid plan input", () => {
  assert.throws(
    () => getLearningPlanStreakSummary(null),
    /không hợp lệ/,
  );
});
