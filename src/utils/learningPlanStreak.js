const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];
const DEFAULT_ACTIVITY_WEEKS = 12;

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

function getCompletedMinutesByDate(plan) {
  const minutesByDate = new Map();

  for (const session of plan.sessions) {
    if (
      !session.completed ||
      typeof session.scheduledFor !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(session.scheduledFor)
    ) {
      continue;
    }

    minutesByDate.set(
      session.scheduledFor,
      (minutesByDate.get(session.scheduledFor) ?? 0) +
        (Number.isFinite(session.durationMinutes)
          ? Math.max(0, session.durationMinutes)
          : 0),
    );
  }

  return minutesByDate;
}

function getActivityLevel(minutes) {
  if (minutes === 0) return 0;
  if (minutes < 30) return 1;
  if (minutes < 60) return 2;
  if (minutes < 120) return 3;
  return 4;
}

export function getLearningPlanActivityCalendar(
  plan,
  now = new Date(),
  weeks = DEFAULT_ACTIVITY_WEEKS,
) {
  if (!plan || !Array.isArray(plan.sessions)) {
    throw new Error("Kế hoạch học tập không hợp lệ để tạo lịch hoạt động.");
  }
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52) {
    throw new Error("Khoảng thời gian lịch hoạt động không hợp lệ.");
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endDate = new Date(today);
  const daysUntilSunday = (7 - endDate.getDay()) % 7;
  endDate.setDate(endDate.getDate() + daysUntilSunday);

  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - (weeks * 7 - 1));

  const minutesByDate = getCompletedMinutesByDate(plan);
  const days = [];
  for (
    const date = new Date(startDate);
    date <= endDate;
    date.setDate(date.getDate() + 1)
  ) {
    const dateValue = toDateValue(date);
    const isFuture = date > today;
    const completedMinutes = isFuture
      ? 0
      : minutesByDate.get(dateValue) ?? 0;
    days.push({
      date: dateValue,
      completedMinutes,
      level: getActivityLevel(completedMinutes),
      isFuture,
    });
  }

  const completedDays = days.filter(
    ({ completedMinutes, isFuture }) => completedMinutes > 0 && !isFuture,
  ).length;
  const totalCompletedMinutes = days.reduce(
    (total, { completedMinutes, isFuture }) =>
      total + (isFuture ? 0 : completedMinutes),
    0,
  );

  return {
    startDate: toDateValue(startDate),
    endDate: toDateValue(endDate),
    weeks,
    days,
    completedDays,
    totalCompletedMinutes,
  };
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
