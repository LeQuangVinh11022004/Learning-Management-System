export const COURSE_REJECTION_REASONS = [
  "Incomplete content",
  "Inaccurate information",
  "Copyright violation",
  "Poor quality content",
  "Outdated content",
  "Inappropriate language",
  "Lack of structure",
  "Plagiarism",
  "Insensitive content",
  "Non-educational content",
];

export function getCourseRequestId(request) {
  const id = request?.id ?? request?._id;
  return id == null ? "" : String(id);
}

export function filterCourseRequests(requests, search) {
  const query = search.trim().toLocaleLowerCase("vi");
  if (!query) return requests;

  return requests.filter((request) => {
    const course = request.course ?? {};
    const instructor = request.instructor ?? {};
    const fields = [
      course.title,
      course.description,
      instructor.firstName,
      instructor.lastName,
      instructor.email,
      course.price,
    ];
    return fields.some((field) =>
      String(field ?? "").toLocaleLowerCase("vi").includes(query),
    );
  });
}

export function getCourseRequestInstructorName(request) {
  const instructor = request?.instructor ?? {};
  const name = [instructor.firstName, instructor.lastName]
    .filter((part) => typeof part === "string" && part.trim())
    .map((part) => part.trim())
    .join(" ");
  return name || "Chưa có thông tin";
}

export function getSafeCourseImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";

  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}

export function validateCourseRejection(rejection) {
  const errors = {};
  if (!COURSE_REJECTION_REASONS.includes(rejection.reason)) {
    errors.reason = "Vui lòng chọn lý do từ danh sách.";
  }
  if (
    typeof rejection.note !== "string" ||
    rejection.note.trim().length < 10
  ) {
    errors.note = "Ghi chú cần có ít nhất 10 ký tự.";
  } else if (rejection.note.trim().length > 500) {
    errors.note = "Ghi chú không được vượt quá 500 ký tự.";
  }
  return errors;
}

export function validateAdminCategory(category) {
  const errors = {};
  if (typeof category.name !== "string" || !category.name.trim()) {
    errors.name = "Vui lòng nhập tên danh mục.";
  } else if (category.name.trim().length > 80) {
    errors.name = "Tên danh mục không được vượt quá 80 ký tự.";
  }
  if (
    typeof category.description !== "string" ||
    !category.description.trim()
  ) {
    errors.description = "Vui lòng nhập mô tả danh mục.";
  } else if (category.description.trim().length > 500) {
    errors.description = "Mô tả danh mục không được vượt quá 500 ký tự.";
  }
  return errors;
}

export function filterAdminCategories(categories, search, status = "all") {
  const query = search.trim().toLocaleLowerCase("vi");
  return categories.filter((category) => {
    if (category.isDeleted === true) return false;
    const matchesStatus =
      status === "all" ||
      (status === "active" && category.isActive !== false) ||
      (status === "inactive" && category.isActive === false);
    const matchesSearch = [category.name, category.description].some((value) =>
      String(value ?? "").toLocaleLowerCase("vi").includes(query),
    );
    return matchesStatus && matchesSearch;
  });
}
