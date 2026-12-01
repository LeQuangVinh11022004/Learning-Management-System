import test from "node:test";
import assert from "node:assert/strict";
import {
  findCompletedEnrollment,
  formatCertificateDate,
  getCertificateLearnerName,
  isEnrollmentComplete,
} from "../src/utils/courseCertificate.js";

test("finds only completed enrollments for the requested course", () => {
  const completed = {
    course: { id: "course-2", title: "Completed course" },
    progress: 100,
  };
  const enrollments = [
    { course: { id: "course-1" }, progress: 100 },
    { course: { id: "course-2" }, progress: 72 },
    completed,
  ];

  assert.equal(findCompletedEnrollment(enrollments, "course-2"), completed);
  assert.equal(findCompletedEnrollment(enrollments, "course-3"), null);
});

test("accepts explicit completion and rejects incomplete or malformed data", () => {
  const completed = { course: { _id: 42 }, isCompleted: true };

  assert.equal(findCompletedEnrollment([completed], "42"), completed);
  assert.equal(
    findCompletedEnrollment([{ course: { id: "42" }, progress: 99 }], "42"),
    null,
  );
  assert.equal(isEnrollmentComplete({ progress: 99.5 }), false);
  assert.equal(isEnrollmentComplete({ progress: "100" }), true);
  assert.equal(isEnrollmentComplete({ isCompleted: true }), true);
  assert.equal(findCompletedEnrollment(null, "42"), null);
});

test("formats the learner name with a safe fallback", () => {
  assert.equal(
    getCertificateLearnerName({ firstName: "  Linh ", lastName: "Nguyen " }),
    "Linh Nguyen",
  );
  assert.equal(getCertificateLearnerName({}), "Học viên");
});

test("formats issue dates and rejects invalid dates", () => {
  assert.match(formatCertificateDate(new Date(2026, 0, 2)), /2026/);
  assert.throws(() => formatCertificateDate(new Date(Number.NaN)));
});
