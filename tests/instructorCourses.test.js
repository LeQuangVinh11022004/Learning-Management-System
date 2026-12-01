import test from "node:test";
import assert from "node:assert/strict";
import {
  getInstructorCourseStatus,
  validateInstructorCourse,
} from "../src/utils/instructorCourses.js";

test("validates the required instructor course fields and price limits", () => {
  assert.deepEqual(validateInstructorCourse({}), {
    title: "Vui lòng nhập tên khóa học.",
    imageUrl: "Vui lòng nhập URL ảnh.",
    description: "Vui lòng nhập mô tả khóa học.",
    category: "Vui lòng chọn danh mục.",
    price: "Giá phải lớn hơn 0 và không vượt quá 10.000.000.",
    discount: "Giảm giá phải từ 0 đến 10%.",
  });

  assert.deepEqual(
    validateInstructorCourse({
      title: "Course",
      imageUrl: "https://example.com/course.jpg",
      description: "Description",
      category: "category-1",
      price: "10000000",
      discount: "10",
    }),
    {},
  );
});

test("rejects whitespace-only fields and out-of-range numbers", () => {
  const errors = validateInstructorCourse({
    title: " ",
    imageUrl: " ",
    description: " ",
    category: "",
    price: "0",
    discount: "11",
  });

  assert.ok(errors.title);
  assert.ok(errors.imageUrl);
  assert.ok(errors.description);
  assert.ok(errors.category);
  assert.ok(errors.price);
  assert.ok(errors.discount);
});

test("maps course approval and activation flags to readable states", () => {
  assert.equal(getInstructorCourseStatus({ isConfirmed: true }), "active");
  assert.equal(
    getInstructorCourseStatus({ isConfirmed: true, isActive: false }),
    "inactive",
  );
  assert.equal(getInstructorCourseStatus({ isConfirmed: false }), "pending");
});
