import { DEFAULT_SESSION_START_TIME } from "./learningPlan.js";

export const DEFAULT_REMINDER_MINUTES_BEFORE = 15;
const MAX_REMINDER_MINUTES_BEFORE = 1440;
const REMINDER_HISTORY_DAYS = 90;

function getReminderStorageKey(userId) {
  if (!userId) {
    throw new Error("Thiếu thông tin tài khoản để lưu trạng thái nhắc lịch.");
  }

  return `lms:learning-plan-reminders:${encodeURIComponent(userId)}`;
}

function getSessionReminderKey(session) {
  const scheduledTime = session.scheduledTime ?? DEFAULT_SESSION_START_TIME;
  return `${session.id}:${session.scheduledFor}T${scheduledTime}`;
}

function getSessionStart(session) {
  const scheduledTime = session.scheduledTime ?? DEFAULT_SESSION_START_TIME;
  if (
    typeof session.scheduledFor !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(session.scheduledFor) ||
    typeof scheduledTime !== "string" ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(scheduledTime)
  ) {
    return null;
  }

  const [year, month, day] = session.scheduledFor.split("-").map(Number);
  const [hours, minutes] = scheduledTime.split(":").map(Number);
  const start = new Date(year, month - 1, day, hours, minutes);
  if (
    start.getFullYear() !== year ||
    start.getMonth() !== month - 1 ||
    start.getDate() !== day
  ) {
    return null;
  }

  return start;
}

function loadReminderHistory(storage, userId) {
  const storedValue = storage.getItem(getReminderStorageKey(userId));
  if (storedValue === null) return [];

  let history;
  try {
    history = JSON.parse(storedValue);
  } catch {
    throw new Error("Dữ liệu trạng thái nhắc lịch không hợp lệ.");
  }

  if (
    !Array.isArray(history) ||
    !history.every(
      (entry) =>
        entry &&
        typeof entry.key === "string" &&
        typeof entry.remindedAt === "number" &&
        Number.isFinite(entry.remindedAt),
    )
  ) {
    throw new Error("Dữ liệu trạng thái nhắc lịch không hợp lệ.");
  }

  return history;
}

function saveReminderHistory(storage, userId, history, now) {
  const minimumTimestamp =
    now.getTime() - REMINDER_HISTORY_DAYS * 24 * 60 * 60 * 1000;
  const recentHistory = history
    .filter(({ remindedAt }) => remindedAt >= minimumTimestamp)
    .slice(-500);

  storage.setItem(
    getReminderStorageKey(userId),
    JSON.stringify(recentHistory),
  );
}

export function getPendingLearningPlanReminders(
  storage,
  userId,
  sessions,
  now = new Date(),
  minutesBefore = DEFAULT_REMINDER_MINUTES_BEFORE,
) {
  if (
    !Array.isArray(sessions) ||
    !Number.isInteger(minutesBefore) ||
    minutesBefore < 0 ||
    minutesBefore > MAX_REMINDER_MINUTES_BEFORE
  ) {
    throw new Error("Thông tin nhắc lịch học không hợp lệ.");
  }

  const history = loadReminderHistory(storage, userId);
  const notifiedKeys = new Set(history.map(({ key }) => key));
  const nowTimestamp = now.getTime();
  const leadTimeMs = minutesBefore * 60 * 1000;

  return sessions.flatMap((session) => {
    if (
      !session ||
      typeof session.id !== "string" ||
      typeof session.courseTitle !== "string" ||
      session.completed
    ) {
      return [];
    }

    const startsAt = getSessionStart(session);
    if (!startsAt) return [];

    const startsAtTimestamp = startsAt.getTime();
    const reminderKey = getSessionReminderKey(session);
    if (
      notifiedKeys.has(reminderKey) ||
      nowTimestamp < startsAtTimestamp - leadTimeMs ||
      nowTimestamp >= startsAtTimestamp
    ) {
      return [];
    }

    return [
      {
        key: reminderKey,
        sessionId: session.id,
        courseTitle: session.courseTitle,
        scheduledFor: session.scheduledFor,
        scheduledTime: session.scheduledTime ?? DEFAULT_SESSION_START_TIME,
        startsAt,
      },
    ];
  });
}

export function markLearningPlanReminderSent(
  storage,
  userId,
  reminder,
  now = new Date(),
) {
  if (
    !reminder ||
    typeof reminder.sessionId !== "string" ||
    typeof reminder.scheduledFor !== "string" ||
    typeof reminder.scheduledTime !== "string"
  ) {
    throw new Error("Thông tin nhắc lịch học không hợp lệ.");
  }

  const key = getSessionReminderKey({
    id: reminder.sessionId,
    scheduledFor: reminder.scheduledFor,
    scheduledTime: reminder.scheduledTime,
  });
  const history = loadReminderHistory(storage, userId);
  if (!history.some((entry) => entry.key === key)) {
    history.push({ key, remindedAt: now.getTime() });
    saveReminderHistory(storage, userId, history, now);
  }
}

export function getSessionReminderDate(session) {
  const startsAt = getSessionStart(session);
  return startsAt ? new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(startsAt) : "";
}
