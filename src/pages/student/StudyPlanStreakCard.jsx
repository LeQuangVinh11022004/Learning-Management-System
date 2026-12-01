function StudyPlanStreakCard({ summary, achievements }) {
  return (
    <section
      aria-labelledby="study-plan-streak-title"
      className="study-plan__streak"
    >
      <div className="study-plan__streak-summary">
        <p className="library-eyebrow">Duy trì thói quen</p>
        <h3 id="study-plan-streak-title">
          {summary.currentStreak} ngày học liên tiếp
        </h3>
        <p>
          Kỷ lục: {summary.longestStreak} ngày · {summary.completedStudyDays}{" "}
          ngày đã học
        </p>
        {summary.nextMilestoneDays ? (
          <p>
            Còn {summary.daysToNextMilestone} ngày để đạt mốc{" "}
            {summary.nextMilestoneDays} ngày.
          </p>
        ) : (
          <p>Bạn đã đạt tất cả các mốc chuỗi học hiện có.</p>
        )}
      </div>
      <ul aria-label="Thành tích chuỗi học" className="study-plan__badges">
        {achievements.map(({ days, earned, isNext }) => (
          <li
            aria-label={`${days} ngày${earned ? ", đã đạt" : isNext ? ", mốc tiếp theo" : ", chưa đạt"}`}
            className={[
              earned ? "is-earned" : "",
              isNext ? "is-next" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            key={days}
            title={`${days} ngày học liên tiếp`}
          >
            <span aria-hidden="true">{earned ? "★" : "☆"}</span>
            <strong>{days}</strong>
            <small>ngày</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default StudyPlanStreakCard;
