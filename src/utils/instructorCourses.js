export function validateInstructorCourse(course) {
  const errors = {};

  if (!course.title?.trim()) errors.title = "Vui lòng nhập tên khóa học.";
  if (!course.imageUrl?.trim()) errors.imageUrl = "Vui lòng nhập URL ảnh.";
  else {
    try {
      const imageUrl = new URL(course.imageUrl);
      if (!["http:", "https:"].includes(imageUrl.protocol)) {
        errors.imageUrl = "URL ảnh phải dùng HTTP hoặc HTTPS.";
      }
    } catch {
      errors.imageUrl = "Vui lòng nhập URL ảnh hợp lệ.";
    }
  }
  if (!course.description?.trim()) {
    errors.description = "Vui lòng nhập mô tả khóa học.";
  }
  if (!course.category) errors.category = "Vui lòng chọn danh mục.";

  const price = Number(course.price);
  if (!Number.isFinite(price) || price <= 0 || price > 10000000) {
    errors.price = "Giá phải lớn hơn 0 và không vượt quá 10.000.000.";
  }

  const discount = Number(course.discount);
  if (!Number.isFinite(discount) || discount < 0 || discount > 10) {
    errors.discount = "Giảm giá phải từ 0 đến 10%.";
  }

  return errors;
}

export function getInstructorCourseStatus(course) {
  if (course?.isConfirmed !== true) return "pending";
  return course?.isActive === false ? "inactive" : "active";
}

export function filterInstructorCourses(courses, { search = "", status = "all" } = {}) {
  const query = search.trim().toLocaleLowerCase("vi");

  return courses.filter((course) => {
    const matchesStatus =
      status === "all" || getInstructorCourseStatus(course) === status;
    const matchesSearch = (course.title ?? "")
      .toLocaleLowerCase("vi")
      .includes(query);
    return matchesStatus && matchesSearch;
  });
}

export function getInstructorCourseFormValues(course) {
  const category = course?.category;

  return {
    title: course?.title ?? "",
    imageUrl: course?.imageUrl ?? "",
    description: course?.description ?? "",
    price: course?.price == null ? "" : String(course.price),
    discount: course?.discount == null ? "0" : String(course.discount),
    category:
      category && typeof category === "object"
        ? String(category.id ?? category._id ?? "")
        : String(category ?? ""),
  };
}

export function validateCourseSection(section) {
  const errors = {};
  if (!section.title?.trim()) errors.title = "Vui lòng nhập tên chương.";
  if (!Number.isInteger(Number(section.index)) || Number(section.index) < 1) {
    errors.index = "Thứ tự chương phải là số nguyên lớn hơn 0.";
  }
  return errors;
}

export function validateCourseLesson(lesson) {
  const errors = {};
  if (!lesson.title?.trim()) errors.title = "Vui lòng nhập tên bài học.";
  if (!lesson.description?.trim()) {
    errors.description = "Vui lòng nhập mô tả bài học.";
  }
  if (!Number.isInteger(Number(lesson.index)) || Number(lesson.index) < 1) {
    errors.index = "Thứ tự bài học phải là số nguyên lớn hơn 0.";
  }

  try {
    const url = new URL(lesson.videoUrl);
    if (!["http:", "https:"].includes(url.protocol)) {
      errors.videoUrl = "Đường dẫn video phải dùng HTTP hoặc HTTPS.";
    }
  } catch {
    errors.videoUrl = "Vui lòng nhập đường dẫn video hợp lệ.";
  }

  return errors;
}
