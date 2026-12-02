import test from "node:test";
import assert from "node:assert/strict";
import {
  COURSE_REJECTION_REASONS,
  filterAdminCategories,
  filterCourseRequests,
  getCourseRequestId,
  getCourseRequestInstructorName,
  getSafeCourseImageUrl,
  validateCourseRejection,
  validateAdminCategory,
} from "../src/utils/adminCourseReview.js";

test("filters course review requests by title, description, and instructor", () => {
  const first = {
    course: { title: "React cơ bản", description: "Dành cho người mới" },
    instructor: { firstName: "Minh", lastName: "Nguyen", email: "minh@example.com" },
  };
  const second = {
    course: { title: "JavaScript nâng cao" },
    instructor: { firstName: "Linh", email: "linh@example.com" },
  };

  assert.deepEqual(filterCourseRequests([first, second], "REACT"), [first]);
  assert.deepEqual(filterCourseRequests([first, second], "linh"), [second]);
  assert.deepEqual(filterCourseRequests([first, second], "người mới"), [first]);
  assert.equal(filterCourseRequests([first, second], "  ").length, 2);
});

test("normalizes request ids and instructor display names", () => {
  assert.equal(getCourseRequestId({ _id: 42 }), "42");
  assert.equal(getCourseRequestId({}), "");
  assert.equal(
    getCourseRequestInstructorName({
      instructor: { firstName: " Linh ", lastName: " Nguyen " },
    }),
    "Linh Nguyen",
  );
  assert.equal(getCourseRequestInstructorName({}), "Chưa có thông tin");
});

test("only returns HTTP or HTTPS course image URLs", () => {
  assert.equal(
    getSafeCourseImageUrl("https://example.com/image.jpg"),
    "https://example.com/image.jpg",
  );
  assert.equal(getSafeCourseImageUrl("javascript:alert(1)"), "");
  assert.equal(getSafeCourseImageUrl("not a URL"), "");
});

test("validates rejection reason and a useful bounded note", () => {
  assert.deepEqual(
    validateCourseRejection({
      reason: COURSE_REJECTION_REASONS[0],
      note: "Please add the missing course sections.",
    }),
    {},
  );
  assert.ok(
    validateCourseRejection({ reason: "Other", note: "short" }).reason,
  );
  assert.ok(
    validateCourseRejection({
      reason: COURSE_REJECTION_REASONS[0],
      note: "x".repeat(501),
    }).note,
  );
});

test("validates category fields and their length limits", () => {
  assert.deepEqual(
    validateAdminCategory({
      name: "Programming",
      description: "Programming courses",
    }),
    {},
  );
  assert.ok(validateAdminCategory({ name: " ", description: " " }).name);
  assert.ok(
    validateAdminCategory({
      name: "n".repeat(81),
      description: "valid",
    }).name,
  );
  assert.ok(
    validateAdminCategory({
      name: "valid",
      description: "d".repeat(501),
    }).description,
  );
});

test("filters deleted, active, inactive, and matching categories", () => {
  const active = { name: "Programming", isActive: true };
  const inactive = { name: "Design", isActive: false };
  const deleted = { name: "Archived", isDeleted: true, isActive: true };
  const categories = [active, inactive, deleted];

  assert.deepEqual(filterAdminCategories(categories, "", "active"), [active]);
  assert.deepEqual(
    filterAdminCategories(categories, "des", "inactive"),
    [inactive],
  );
  assert.deepEqual(filterAdminCategories(categories, "", "all"), [
    active,
    inactive,
  ]);
});
