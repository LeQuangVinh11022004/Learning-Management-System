import test from "node:test";
import assert from "node:assert/strict";
import {
  filterInstructorCourses,
  getInstructorCourseStatus,
  validateCourseLesson,
  validateCourseSection,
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

test("requires course image and video links to use HTTP or HTTPS", () => {
  const imageErrors = validateInstructorCourse({
    title: "Course",
    imageUrl: "javascript:alert(1)",
    description: "Description",
    category: "category-1",
    price: "100",
    discount: "0",
  });
  assert.match(imageErrors.imageUrl, /HTTP hoặc HTTPS/);

  assert.match(
    validateCourseLesson({
      title: "Lesson",
      description: "Description",
      videoUrl: "javascript:alert(1)",
      index: "1",
    }).videoUrl,
    /HTTP hoặc HTTPS/,
  );
});

test("validates section and lesson ordering and required content", () => {
  assert.deepEqual(validateCourseSection({ title: "Chapter", index: "2" }), {});
  assert.ok(validateCourseSection({ title: " ", index: "1.5" }).title);
  assert.ok(validateCourseSection({ title: "Chapter", index: "1.5" }).index);
  assert.deepEqual(
    validateCourseLesson({
      title: "Lesson",
      description: "Description",
      videoUrl: "https://example.com/video",
      index: "1",
    }),
    {},
  );
  assert.ok(
    validateCourseLesson({
      title: " ",
      description: "",
      videoUrl: "not a URL",
      index: "0",
    }).videoUrl,
  );
});

test("maps course approval and activation flags to readable states", () => {
  assert.equal(getInstructorCourseStatus({ isConfirmed: true }), "active");
  assert.equal(
    getInstructorCourseStatus({ isConfirmed: true, isActive: false }),
    "inactive",
  );
  assert.equal(getInstructorCourseStatus({ isConfirmed: false }), "pending");
});

test("filters courses by title and approval or activation state", () => {
  const courses = [
    { title: "React Basics", isConfirmed: true, isActive: true },
    { title: "React Advanced", isConfirmed: true, isActive: false },
    { title: "JavaScript", isConfirmed: false, isActive: true },
  ];

  assert.deepEqual(
    filterInstructorCourses(courses, { search: "react", status: "all" }),
    courses.slice(0, 2),
  );
  assert.deepEqual(
    filterInstructorCourses(courses, { status: "inactive" }),
    [courses[1]],
  );
  assert.deepEqual(
    filterInstructorCourses(courses, { status: "pending" }),
    [courses[2]],
  );
});
