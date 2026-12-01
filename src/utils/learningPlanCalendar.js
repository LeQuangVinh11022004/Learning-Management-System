import { DEFAULT_SESSION_START_TIME } from "./learningPlan.js";

function escapeCalendarText(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Ngày phiên học không hợp lệ để xuất lịch.");
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new Error("Ngày phiên học không hợp lệ để xuất lịch.");
  }

  return `${year}${month}${day}`;
}

function getCalendarDateTime(date, time) {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const value = new Date(year, month - 1, day, hours, minutes);
  if (
    value.getFullYear() !== year ||
    value.getMonth() !== month - 1 ||
    value.getDate() !== day ||
    value.getHours() !== hours ||
    value.getMinutes() !== minutes
  ) {
    throw new Error("Giờ phiên học không hợp lệ để xuất lịch.");
  }

  return value;
}

function formatTimedCalendarDate(value) {
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0"),
  ].join("") +
    "T" +
    `${String(value.getHours()).padStart(2, "0")}${String(value.getMinutes()).padStart(2, "0")}00`;
}

function foldCalendarLine(line) {
  const chunks = [];
  let chunk = "";
  let chunkBytes = 0;
  const encoder = new TextEncoder();

  for (const character of line) {
    const characterBytes = encoder.encode(character).length;
    const byteLimit = chunks.length === 0 ? 75 : 74;

    if (chunkBytes + characterBytes > byteLimit) {
      chunks.push(chunk);
      chunk = character;
      chunkBytes = characterBytes;
    } else {
      chunk += character;
      chunkBytes += characterBytes;
    }
  }

  chunks.push(chunk);
  return chunks.join("\r\n ");
}

function formatTimestamp(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function createLearningPlanCalendar(plan, now = new Date()) {
  if (!plan || !Array.isArray(plan.sessions)) {
    throw new Error("Kế hoạch học tập không hợp lệ để xuất lịch.");
  }

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Learning Management System//Study Plan//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  for (const session of plan.sessions) {
    if (
      !session ||
      typeof session.id !== "string" ||
      typeof session.courseTitle !== "string" ||
      !Number.isInteger(session.durationMinutes) ||
      session.durationMinutes < 1 ||
      session.durationMinutes > 1440
    ) {
      throw new Error("Thông tin phiên học không hợp lệ để xuất lịch.");
    }
    formatCalendarDate(session.scheduledFor);
    const scheduledTime =
      session.scheduledTime ?? DEFAULT_SESSION_START_TIME;
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(scheduledTime)) {
      throw new Error("Giờ phiên học không hợp lệ để xuất lịch.");
    }
    const start = getCalendarDateTime(session.scheduledFor, scheduledTime);
    const end = new Date(
      start.getTime() + Number(session.durationMinutes || 0) * 60 * 1000,
    );
    const title = escapeCalendarText(session.courseTitle);
    const status = session.completed ? "Completed" : "Planned";
    const description = escapeCalendarText(
      `${session.durationMinutes} minutes · ${status}`,
    );

    lines.push(
      "BEGIN:VEVENT",
      `UID:${encodeURIComponent(session.id)}@learning-management-system`,
      `DTSTAMP:${formatTimestamp(now)}`,
      `DTSTART:${formatTimedCalendarDate(start)}`,
      `DTEND:${formatTimedCalendarDate(end)}`,
      `SUMMARY:${title}`,
      `DESCRIPTION:${description}`,
      session.completed ? "STATUS:CONFIRMED" : "STATUS:TENTATIVE",
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return `${lines.map(foldCalendarLine).join("\r\n")}\r\n`;
}

export function getLearningPlanCalendarFilename(now = new Date()) {
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return `learning-plan-${date}.ics`;
}
