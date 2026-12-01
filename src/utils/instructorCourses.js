export function validateInstructorCourse(course) {
  const errors = {};

  if (!course.title?.trim()) errors.title = "Vui lòng nhập tên khóa học.";
  if (!course.imageUrl?.trim()) errors.imageUrl = "Vui lòng nhập URL ảnh.";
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
