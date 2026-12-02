import test from "node:test";
import assert from "node:assert/strict";
import {
  filterInstructorCourseRequests,
  getInstructorRequestCounts,
  getInstructorRequestId,
  getInstructorRequestStatus,
  getSafeInstructorCourseImageUrl,
} from "../src/utils/instructorCourseRequests.js";

test("classifies rejected requests by status or admin feedback", () => {
  assert.equal(getInstructorRequestStatus({ status: "Rejected" }), "rejected");
  assert.equal(
    getInstructorRequestStatus({ status: "Pending", reason: "Incomplete" }),
    "rejected",
  );
  assert.equal(getInstructorRequestStatus({ status: "Pending" }), "pending");
});

test("filters requests by status and searches course and rejection feedback", () => {
  const pending = {
    id: "request-1",
    status: "Pending",
    course: { title: "React Basics", category: { name: "Frontend" } },
  };
  const rejected = {
    id: "request-2",
    status: "Rejected",
    reason: "Incomplete content",
    note: "Add missing lessons before submitting again.",
    course: { title: "JavaScript" },
  };
  const requests = [pending, rejected];

  assert.deepEqual(
    filterInstructorCourseRequests(requests, { status: "pending" }),
    [pending],
  );
  assert.deepEqual(
    filterInstructorCourseRequests(requests, { search: "missing lessons" }),
    [rejected],
  );
  assert.deepEqual(
    filterInstructorCourseRequests(requests, { search: "frontend" }),
    [pending],
  );
  assert.equal(
    filterInstructorCourseRequests(requests, { search: "  " }).length,
    2,
  );
});

test("counts request states and safely handles ids and image URLs", () => {
  const requests = [
    { _id: 42, status: "Pending" },
    { id: "rejected", reason: "Incomplete" },
  ];

  assert.deepEqual(getInstructorRequestCounts(requests), {
    all: 2,
    pending: 1,
    rejected: 1,
  });
  assert.equal(getInstructorRequestId(requests[0]), "42");
  assert.equal(getInstructorRequestId({}), "");
  assert.equal(
    getSafeInstructorCourseImageUrl("https://example.com/course.png"),
    "https://example.com/course.png",
  );
  assert.equal(
    getSafeInstructorCourseImageUrl("javascript:alert(1)"),
    "",
  );
});
