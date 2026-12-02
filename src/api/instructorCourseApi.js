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

export async function updateInstructorCourse(courseId, changes) {
  if (!courseId) {
    throw new Error("Không tìm thấy mã khóa học để cập nhật.");
  }

  const response = await api.put(
    `/courses/update/${encodeURIComponent(courseId)}`,
    changes,
  );
  return response.data?.data ?? response.data;
}

export async function fetchInstructorCourseById(courseId) {
  if (!courseId) {
    throw new Error("Không tìm thấy mã khóa học.");
  }

  const response = await api.get(
    `/courses/detail/${encodeURIComponent(courseId)}`,
  );
  const course = response.data?.data ?? response.data;
  if (!course || typeof course !== "object" || Array.isArray(course)) {
    throw new Error("Dữ liệu khóa học từ máy chủ không hợp lệ.");
  }

  return course;
}

export async function createCourseSection(section) {
  const response = await api.post("/courses/title/create", section);
  return response.data?.data ?? response.data;
}

export async function createCourseLesson(lesson) {
  const response = await api.post("/lessons/create", lesson);
  return response.data?.data ?? response.data;
}

export async function deleteCourseLesson(lessonId) {
  if (!lessonId) {
    throw new Error("Không tìm thấy mã bài học để xóa.");
  }

  await api.put(`/lessons/delete/${encodeURIComponent(lessonId)}`);
}

export async function fetchInstructorCourseRequests() {
  const response = await api.get("/requesteds/my-requesteds");
  const payload = response.data?.data ?? response.data;
  const requests = Array.isArray(payload) ? payload : payload?.results;

  if (!Array.isArray(requests)) {
    throw new Error("Dữ liệu yêu cầu khóa học từ máy chủ không hợp lệ.");
  }

  return requests;
}
