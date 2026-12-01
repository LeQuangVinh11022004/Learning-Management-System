import api from "./api.js";

function getPagedResults(response, label) {
  const payload = response.data?.data ?? response.data;
  if (Array.isArray(payload)) {
    return { results: payload, totalPages: 1 };
  }

  if (!Array.isArray(payload?.results)) {
    throw new Error(`Dữ liệu ${label} từ máy chủ không hợp lệ.`);
  }

  return {
    results: payload.results,
    totalPages: Number.isInteger(payload.totalPages)
      ? Math.max(payload.totalPages, 1)
      : 1,
  };
}

async function fetchAllPages(path, label) {
  const items = [];
  let page = 1;
  let totalPages = 1;

  do {
    const response = await api.get(path, { params: { page } });
    const result = getPagedResults(response, label);
    items.push(...result.results);
    totalPages = result.totalPages;
    page += 1;
  } while (page <= totalPages);

  return items;
}

export async function fetchInstructorCourses(userId) {
  if (!userId) {
    throw new Error("Không tìm thấy mã giảng viên để tải khóa học.");
  }

  return fetchAllPages(
    `/courses/${encodeURIComponent(userId)}/`,
    "khóa học của giảng viên",
  );
}

export async function fetchInstructorCourseCategories() {
  return fetchAllPages("/categories", "danh mục khóa học");
}

export async function createInstructorCourse(course) {
  const response = await api.post("/courses/create", course);
  return response.data?.data ?? response.data;
}
