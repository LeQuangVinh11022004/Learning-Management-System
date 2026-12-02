import api from "./api.js";

function getRequestPage(response) {
  const payload = response.data?.data ?? response.data;
  if (!Array.isArray(payload?.results)) {
    throw new Error("Dữ liệu yêu cầu duyệt khóa học từ máy chủ không hợp lệ.");
  }

  return {
    results: payload.results,
    totalPages: Number.isInteger(payload.totalPages)
      ? Math.max(payload.totalPages, 1)
      : 1,
  };
}

export async function fetchPendingCourseRequests() {
  const requests = [];
  let page = 1;
  let totalPages = 1;

  do {
    const response = await api.get("/admin/requesteds", {
      params: { page, status: "Pending" },
    });
    const result = getRequestPage(response);
    requests.push(...result.results);
    totalPages = result.totalPages;
    page += 1;
  } while (page <= totalPages);

  return requests;
}

export async function approveCourseRequest(requestId) {
  if (!requestId) throw new Error("Không tìm thấy mã yêu cầu duyệt.");
  const response = await api.patch(
    `/admin/confirm-requested/${encodeURIComponent(requestId)}`,
  );
  return response.data;
}

export async function rejectCourseRequest(requestId, rejection) {
  if (!requestId) throw new Error("Không tìm thấy mã yêu cầu duyệt.");
  const response = await api.patch(
    `/admin/cancel-requested/${encodeURIComponent(requestId)}`,
    rejection,
  );
  return response.data;
}

export async function fetchAdminCategories() {
  const categories = [];
  let page = 1;
  let totalPages = 1;

  do {
    const response = await api.get("/admin/categories", { params: { page } });
    const payload = response.data?.data ?? response.data;
    if (!Array.isArray(payload?.results)) {
      throw new Error("Dữ liệu danh mục từ máy chủ không hợp lệ.");
    }
    categories.push(...payload.results);
    totalPages = Number.isInteger(payload.totalPages)
      ? Math.max(payload.totalPages, 1)
      : 1;
    page += 1;
  } while (page <= totalPages);

  return categories;
}

export async function createAdminCategory(category) {
  const response = await api.post("/admin/categories/create", category);
  return response.data?.data ?? response.data;
}

export async function updateAdminCategory(categoryId, changes) {
  if (!categoryId) throw new Error("Không tìm thấy mã danh mục.");
  const response = await api.patch(
    `/admin/categories/editCategory/${encodeURIComponent(categoryId)}`,
    changes,
  );
  return response.data?.data ?? response.data;
}

export async function setAdminCategoryActive(categoryId, isActive) {
  if (!categoryId) throw new Error("Không tìm thấy mã danh mục.");
  const response = await api.patch(
    `/admin/categories/changeActiveStatus/${encodeURIComponent(categoryId)}`,
    { isActive },
  );
  return response.data?.data ?? response.data;
}

export async function softDeleteAdminCategory(categoryId) {
  if (!categoryId) throw new Error("Không tìm thấy mã danh mục.");
  const response = await api.patch(
    `/admin/categories/delete/${encodeURIComponent(categoryId)}`,
    { isDeleted: true },
  );
  return response.data?.data ?? response.data;
}
