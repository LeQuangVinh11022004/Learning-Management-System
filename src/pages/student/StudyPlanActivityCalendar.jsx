function getLocalDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatMonth(value) {
  return new Intl.DateTimeFormat("vi-VN", { month: "short" }).format(
    getLocalDate(value),
  );
}

function formatDay(value) {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(getLocalDate(value));
}

function formatMinutes(minutes) {
  return `${minutes} phút`;
}

function StudyPlanActivityCalendar({ activity }) {
  const weeks = Array.from({ length: activity.weeks }, (_, weekIndex) =>
    activity.days.slice(weekIndex * 7, weekIndex * 7 + 7),
  );

  return (
    <section
      aria-labelledby="study-plan-activity-title"
      className="study-plan__activity"
    >
      <div className="study-plan__activity-heading">
        <div>
          <p className="library-eyebrow">Lịch sử học tập</p>
          <h3 id="study-plan-activity-title">Hoạt động 12 tuần qua</h3>
        </div>
        <p>
          {activity.completedDays} ngày ·{" "}
          {formatMinutes(activity.totalCompletedMinutes)}
        </p>
      </div>
      <div
        aria-label="Thời lượng học hoàn thành từng ngày"
        className="study-plan__activity-scroll"
        role="group"
      >
        <div className="study-plan__activity-grid">
          {weeks.map((days) => (
            <div className="study-plan__activity-week" key={days[0].date}>
              <span className="study-plan__activity-month">
                {formatMonth(
                  days.find((day) => day.date.slice(8, 10) === "01")?.date ??
                    days[0].date,
                )}
              </span>
              {days.map((day) => (
                <span
                  aria-label={`${formatDay(day.date)}: ${formatMinutes(day.completedMinutes)}${day.isFuture ? ", chưa tới" : ""}`}
                  className="study-plan__activity-day"
                  data-level={day.level}
                  key={day.date}
                  title={`${formatDay(day.date)} · ${formatMinutes(day.completedMinutes)}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div aria-label="Mức độ hoạt động" className="study-plan__activity-legend">
        <span>Ít</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <span
            aria-hidden="true"
            className="study-plan__activity-day"
            data-level={level}
            key={level}
          />
        ))}
        <span>Nhiều</span>
      </div>
    </section>
  );
}

export default StudyPlanActivityCalendar;
