function getCourse(enrollment) {
  return enrollment?.course ?? enrollment;
}

export function isEnrollmentComplete(enrollment) {
  if (enrollment?.isCompleted === true) return true;

  const progress = Number(enrollment?.progress);
  return Number.isFinite(progress) && progress >= 100;
}

export function findCompletedEnrollment(enrollments, courseId) {
  if (!Array.isArray(enrollments) || courseId == null) return null;

  return (
    enrollments.find((enrollment) => {
      const course = getCourse(enrollment);
      const enrolledCourseId = course?.id ?? course?._id;
      return (
        enrolledCourseId != null &&
        String(enrolledCourseId) === String(courseId) &&
        isEnrollmentComplete(enrollment)
      );
    }) ?? null
  );
}

export function getCertificateLearnerName(user) {
  const name = [user?.firstName, user?.lastName]
    .filter((part) => typeof part === "string" && part.trim())
    .map((part) => part.trim())
    .join(" ");

  const fallbackName =
    typeof user?.name === "string" ? user.name.trim() : "";
  return name || fallbackName || "Học viên";
}

export function formatCertificateDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new Error("Ngày cấp chứng nhận không hợp lệ.");
  }

  return new Intl.DateTimeFormat("vi-VN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}
