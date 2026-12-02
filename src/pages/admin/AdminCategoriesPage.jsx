import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  createAdminCategory,
  fetchAdminCategories,
  setAdminCategoryActive,
  softDeleteAdminCategory,
  updateAdminCategory,
} from "../../api/adminCourseApi.js";
import { fetchCurrentUser } from "../../api/studentLibraryApi.js";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage.js";
import {
  filterAdminCategories,
  validateAdminCategory,
} from "../../utils/adminCourseReview.js";
import "../student/StudentLibraryPages.css";
import "./AdminCategoriesPage.css";

const EMPTY_CATEGORY = { name: "", description: "" };
const PAGE_SIZE = 8;
const FILTERS = [
  ["all", "Tất cả"],
  ["active", "Đang hoạt động"],
  ["inactive", "Đã tạm ngưng"],
];

function getCategoryId(category) {
  const id = category?.id ?? category?._id;
  return id == null ? "" : String(id);
}

function AdminCategoriesPage() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(EMPTY_CATEGORY);
  const [editingId, setEditingId] = useState("");
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pendingId, setPendingId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadCategories = useCallback(async () => {
    const result = await fetchAdminCategories();
    setCategories(result);
  }, []);

  useEffect(() => {
    let isCurrent = true;

    async function loadPage() {
      if (!window.localStorage.getItem("accessToken")) {
        navigate("/login", { replace: true });
        return;
      }

      setIsLoading(true);
      setErrorMessage("");
      try {
        const user = await fetchCurrentUser();
        if (!isCurrent) return;
        const role = String(user.role ?? user.userRole ?? "").toLowerCase();
        if (role !== "admin") {
          setIsAdmin(false);
          return;
        }

        setIsAdmin(true);
        const result = await fetchAdminCategories();
        if (!isCurrent) return;
        setCategories(result);
      } catch (error) {
        if (isCurrent) {
          setErrorMessage(
            getApiErrorMessage(error, "Không thể tải danh sách danh mục."),
          );
        }
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    }

    loadPage();
    return () => {
      isCurrent = false;
    };
  }, [navigate]);

  const filteredCategories = useMemo(
    () => filterAdminCategories(categories, search, status),
    [categories, search, status],
  );
  const totalPages = Math.ceil(filteredCategories.length / PAGE_SIZE);
  const visibleCategories = filteredCategories.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );

  useEffect(() => {
    if (totalPages === 0 && page !== 1) setPage(1);
    else if (totalPages > 0 && page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  function updateSearch(event) {
    setSearch(event.target.value);
    setPage(1);
  }

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setSuccessMessage("");
  }

  function startEditing(category) {
    setEditingId(getCategoryId(category));
    setForm({
      name: category.name ?? "",
      description: category.description ?? "",
    });
    setErrors({});
    setErrorMessage("");
    setSuccessMessage("");
  }

  function cancelEditing() {
    setEditingId("");
    setForm(EMPTY_CATEGORY);
    setErrors({});
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    const validationErrors = validateAdminCategory(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
      };
      if (editingId) {
        await updateAdminCategory(editingId, payload);
        setSuccessMessage("Danh mục đã được cập nhật.");
      } else {
        await createAdminCategory(payload);
        setSuccessMessage("Danh mục mới đã được tạo.");
      }
      setForm(EMPTY_CATEGORY);
      setEditingId("");
      try {
        await loadCategories();
      } catch (error) {
        setErrorMessage(
          getApiErrorMessage(
            error,
            "Đã lưu danh mục nhưng không thể tải lại danh sách.",
          ),
        );
      }
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể lưu danh mục. Vui lòng thử lại."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggle(category) {
    const categoryId = getCategoryId(category);
    const nextIsActive = category.isActive === false;
    const action = nextIsActive ? "kích hoạt lại" : "tạm ngưng";
    if (!window.confirm(`Bạn có chắc muốn ${action} danh mục này?`)) return;

    setPendingId(categoryId);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      await setAdminCategoryActive(categoryId, nextIsActive);
      setSuccessMessage(
        nextIsActive ? "Danh mục đã được kích hoạt." : "Danh mục đã tạm ngưng.",
      );
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể cập nhật trạng thái danh mục."),
      );
      setPendingId("");
      return;
    }

    try {
      await loadCategories();
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(
          error,
          "Đã cập nhật trạng thái nhưng không thể tải lại danh sách.",
        ),
      );
    } finally {
      setPendingId("");
    }
  }

  async function handleDelete(category) {
    const categoryId = getCategoryId(category);
    if (
      !window.confirm(
        `Xóa danh mục “${category.name}”? Danh mục sẽ không còn xuất hiện trong lựa chọn khóa học.`,
      )
    ) {
      return;
    }

    setPendingId(categoryId);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      await softDeleteAdminCategory(categoryId);
      setSuccessMessage("Danh mục đã được xóa.");
      if (editingId === categoryId) cancelEditing();
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể xóa danh mục. Vui lòng thử lại."),
      );
      setPendingId("");
      return;
    }

    try {
      await loadCategories();
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(
          error,
          "Đã xóa danh mục nhưng không thể tải lại danh sách.",
        ),
      );
    } finally {
      setPendingId("");
    }
  }

  async function handleRefresh() {
    setErrorMessage("");
    try {
      await loadCategories();
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể tải lại danh sách danh mục."),
      );
    }
  }

  return (
    <main className="admin-categories-page">
      <header className="library-header">
        <Link className="library-header__brand" to="/">
          LMS
        </Link>
        <nav aria-label="Điều hướng chính" className="library-header__nav">
          <Link to="/admin/course-review">Duyệt khóa học</Link>
          <Link to="/profile">Tài khoản</Link>
        </nav>
      </header>

      <section className="library-content">
        <Link className="library-back" to="/profile">
          ← Hồ sơ
        </Link>
        {isLoading ? (
          <p aria-live="polite" className="library-state">
            Đang tải danh mục...
          </p>
        ) : !isAdmin ? (
          <div className="library-error" role="alert">
            <p>Chỉ tài khoản quản trị viên mới có thể quản lý danh mục.</p>
            <Link to="/profile">Quay lại hồ sơ</Link>
          </div>
        ) : (
          <>
            <div className="library-title-row">
              <div>
                <p className="library-eyebrow">Không gian quản trị</p>
                <h1>Quản lý danh mục</h1>
                <p className="library-description">
                  Tạo, cập nhật và kiểm soát danh mục khóa học.
                </p>
              </div>
              <span className="library-count">
                {categories.filter((category) => !category.isDeleted).length}{" "}
                danh mục
              </span>
            </div>

            {errorMessage && (
              <div className="library-error" role="alert">
                <p>{errorMessage}</p>
              </div>
            )}
            {successMessage && (
              <p aria-live="polite" className="profile-success" role="status">
                {successMessage}
              </p>
            )}

            <section
              aria-labelledby="admin-category-form-title"
              className="admin-category-form"
            >
              <h2 id="admin-category-form-title">
                {editingId ? "Chỉnh sửa danh mục" : "Tạo danh mục"}
              </h2>
              <form onSubmit={handleSubmit}>
                <label>
                  Tên danh mục
                  <input
                    maxLength={80}
                    name="name"
                    onChange={updateForm}
                    required
                    value={form.name}
                  />
                  {errors.name && <span>{errors.name}</span>}
                </label>
                <label>
                  Mô tả
                  <textarea
                    maxLength={500}
                    name="description"
                    onChange={updateForm}
                    required
                    rows={3}
                    value={form.description}
                  />
                  {errors.description && <span>{errors.description}</span>}
                </label>
                <div className="admin-category-form__actions">
                  <button
                    className="library-primary-link"
                    disabled={isSubmitting}
                    type="submit"
                  >
                    {isSubmitting
                      ? "Đang lưu..."
                      : editingId
                        ? "Lưu thay đổi"
                        : "Tạo danh mục"}
                  </button>
                  {editingId && (
                    <button
                      className="admin-category-secondary"
                      onClick={cancelEditing}
                      type="button"
                    >
                      Hủy chỉnh sửa
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section
              aria-labelledby="admin-category-list-title"
              className="admin-category-list"
            >
              <div className="admin-category-list__heading">
                <h2 id="admin-category-list-title">Danh mục hiện có</h2>
                <label>
                  <span className="visually-hidden">Tìm danh mục</span>
                  <input
                    onChange={updateSearch}
                    placeholder="Tìm tên hoặc mô tả danh mục"
                    type="search"
                    value={search}
                  />
                </label>
              </div>
              <div
                aria-label="Lọc danh mục theo trạng thái"
                className="admin-category-filters"
                role="group"
              >
                {FILTERS.map(([value, label]) => (
                  <button
                    aria-pressed={status === value}
                    className={status === value ? "is-active" : ""}
                    key={value}
                    onClick={() => {
                      setStatus(value);
                      setPage(1);
                    }}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
              {visibleCategories.length === 0 ? (
                <div className="library-empty admin-category-list__empty">
                  <h3>
                    {categories.length === 0
                      ? "Chưa có danh mục nào"
                      : "Không tìm thấy danh mục"}
                  </h3>
                  <p>
                    {categories.length === 0
                      ? "Tạo danh mục đầu tiên bằng biểu mẫu phía trên."
                      : "Hãy đổi trạng thái lọc hoặc từ khóa tìm kiếm."}
                  </p>
                </div>
              ) : (
                <div className="admin-category-table-wrap">
                  <table className="admin-category-table">
                    <thead>
                      <tr>
                        <th>Tên</th>
                        <th>Mô tả</th>
                        <th>Trạng thái</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleCategories.map((category) => {
                        const categoryId = getCategoryId(category);
                        return (
                          <tr key={categoryId || category.name}>
                            <td>{category.name}</td>
                            <td>{category.description}</td>
                            <td>
                              <span
                                className={
                                  category.isActive === false
                                    ? "admin-category-status admin-category-status--inactive"
                                    : "admin-category-status admin-category-status--active"
                                }
                              >
                                {category.isActive === false
                                  ? "Tạm ngưng"
                                  : "Đang hoạt động"}
                              </span>
                            </td>
                            <td>
                              <div className="admin-category-row__actions">
                                <button
                                  disabled={pendingId !== ""}
                                  onClick={() => startEditing(category)}
                                  type="button"
                                >
                                  Sửa
                                </button>
                                <button
                                  disabled={pendingId === categoryId}
                                  onClick={() => handleToggle(category)}
                                  type="button"
                                >
                                  {pendingId === categoryId
                                    ? "Đang lưu..."
                                    : category.isActive === false
                                      ? "Kích hoạt"
                                      : "Tạm ngưng"}
                                </button>
                                <button
                                  className="is-danger"
                                  disabled={pendingId !== ""}
                                  onClick={() => handleDelete(category)}
                                  type="button"
                                >
                                  Xóa
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {totalPages > 1 && (
                <nav
                  aria-label="Phân trang danh mục"
                  className="course-pagination"
                >
                  <button
                    disabled={page === 1}
                    onClick={() => setPage((current) => current - 1)}
                    type="button"
                  >
                    Trước
                  </button>
                  <span>
                    Trang {page} / {totalPages}
                  </span>
                  <button
                    disabled={page === totalPages}
                    onClick={() => setPage((current) => current + 1)}
                    type="button"
                  >
                    Tiếp
                  </button>
                </nav>
              )}
            </section>
            <button
              className="admin-course-review__refresh"
              disabled={pendingId !== "" || isSubmitting}
              onClick={handleRefresh}
              type="button"
            >
              Làm mới danh sách
            </button>
          </>
        )}
      </section>
    </main>
  );
}

export default AdminCategoriesPage;
