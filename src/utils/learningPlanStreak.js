const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];

function toDateValue(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function toLocalDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(value, amount) {
  const date = toLocalDate(value);
  date.setDate(date.getDate() + amount);
  return toDateValue(date);
}

function getCompletedStudyDates(plan) {
  return [
    ...new Set(
      plan.sessions
        .filter(
          (session) =>
            session.completed &&
            typeof session.scheduledFor === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(session.scheduledFor),
        )
        .map(({ scheduledFor }) => scheduledFor),
    ),
  ].sort();
}

function getLongestStreak(dates) {
  let longest = 0;
  let current = 0;
  let previousDate = "";

  for (const date of dates) {
    if (previousDate && addDays(previousDate, 1) === date) {
      current += 1;
    } else {
      current = 1;
    }

    longest = Math.max(longest, current);
    previousDate = date;
  }

  return longest;
}

export function getLearningPlanStreakSummary(plan, now = new Date()) {
  if (!plan || !Array.isArray(plan.sessions)) {
    throw new Error("Kế hoạch học tập không hợp lệ để tính chuỗi học.");
  }

  const completedDates = getCompletedStudyDates(plan);
  const completedDateSet = new Set(completedDates);
  const today = toDateValue(now);
  const yesterday = addDays(today, -1);
  let currentDate = completedDateSet.has(today)
    ? today
    : completedDateSet.has(yesterday)
      ? yesterday
      : "";
  let currentStreak = 0;

  while (currentDate && completedDateSet.has(currentDate)) {
    currentStreak += 1;
    currentDate = addDays(currentDate, -1);
  }

  const longestStreak = getLongestStreak(completedDates);
  const nextMilestoneDays = STREAK_MILESTONES.find(
    (milestone) => milestone > longestStreak,
  );

  return {
    currentStreak,
    longestStreak,
    completedStudyDays: completedDates.length,
    nextMilestoneDays: nextMilestoneDays ?? null,
    daysToNextMilestone:
      nextMilestoneDays == null ? 0 : nextMilestoneDays - currentStreak,
  };
}

export function getLearningPlanAchievements(plan, now = new Date()) {
  const summary = getLearningPlanStreakSummary(plan, now);

  return STREAK_MILESTONES.map((days) => ({
    days,
    earned: summary.longestStreak >= days,
    isNext: summary.nextMilestoneDays === days,
  }));
}
