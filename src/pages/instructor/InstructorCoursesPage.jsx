import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  createInstructorCourse,
  fetchInstructorCourseCategories,
  fetchInstructorCourses,
  fetchInstructorCourseRequests,
  updateInstructorCourse,
} from "../../api/instructorCourseApi.js";
import { fetchCurrentUser } from "../../api/studentLibraryApi.js";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage.js";
import {
  getInstructorCourseStatus,
  filterInstructorCourses,
  getInstructorCourseFormValues,
  validateInstructorCourse,
} from "../../utils/instructorCourses.js";
import {
  filterInstructorCourseRequests,
  getInstructorRequestCounts,
  getInstructorRequestId,
  getInstructorRequestStatus,
  getSafeInstructorCourseImageUrl,
} from "../../utils/instructorCourseRequests.js";
import "../student/StudentLibraryPages.css";
import "./InstructorCoursesPage.css";

const EMPTY_COURSE = {
  title: "",
  imageUrl: "",
  description: "",
  price: "",
  discount: "0",
  category: "",
};

const STATUS_LABELS = {
  active: "Đang hoạt động",
  inactive: "Đã tạm ẩn",
  pending: "Chờ duyệt",
};

const STATUS_FILTERS = [
  ["all", "Tất cả"],
  ["active", "Đang hoạt động"],
  ["inactive", "Đã tạm ẩn"],
  ["pending", "Chờ duyệt"],
];

const REQUEST_FILTERS = [
  ["all", "Tất cả yêu cầu"],
  ["pending", "Đang chờ duyệt"],
  ["rejected", "Cần chỉnh sửa"],
];

function getCourseId(course) {
  const id = course?.id ?? course?._id;
  return id == null ? "" : String(id);
}

function InstructorCoursesPage() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState("");
  const [courses, setCourses] = useState([]);
  const [courseRequests, setCourseRequests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE);
  const [errors, setErrors] = useState({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [requestFilter, setRequestFilter] = useState("all");
  const [editingCourseId, setEditingCourseId] = useState("");
  const [pendingCourseId, setPendingCourseId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [requestError, setRequestError] = useState("");
  const [isInstructor, setIsInstructor] = useState(false);

  const loadCourses = useCallback(async (id) => {
    const result = await fetchInstructorCourses(id);
    setCourses(result);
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
        if (role !== "instructor") {
          setIsInstructor(false);
          return;
        }

        const id = user.id ?? user._id;
        if (!id) throw new Error("Không tìm thấy mã tài khoản giảng viên.");

        setUserId(String(id));
        setIsInstructor(true);
        const [coursesResult, categoriesResult, requestsResult] =
          await Promise.allSettled([
            fetchInstructorCourses(id),
            fetchInstructorCourseCategories(),
            fetchInstructorCourseRequests(),
          ]);
        if (coursesResult.status === "rejected") throw coursesResult.reason;
        if (categoriesResult.status === "rejected") {
          throw categoriesResult.reason;
        }
        if (!isCurrent) return;

        setCourses(coursesResult.value);
        setCategories(
          categoriesResult.value.filter(
            (category) => category.isDeleted !== true,
          ),
        );
        if (requestsResult.status === "fulfilled") {
          setCourseRequests(requestsResult.value);
          setRequestError("");
        } else {
          setCourseRequests([]);
          setRequestError(
            getApiErrorMessage(
              requestsResult.reason,
              "Không thể tải trạng thái xét duyệt.",
            ),
          );
        }
      } catch (error) {
        if (isCurrent) {
          setErrorMessage(
            getApiErrorMessage(error, "Không thể tải trang quản lý khóa học."),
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

  const visibleCourses = useMemo(
    () => filterInstructorCourses(courses, { search, status: statusFilter }),
    [courses, search, statusFilter],
  );
  const visibleRequests = useMemo(
    () =>
      filterInstructorCourseRequests(courseRequests, {
        search,
        status: requestFilter,
      }),
    [courseRequests, requestFilter, search],
  );
  const requestCounts = useMemo(
    () => getInstructorRequestCounts(courseRequests),
    [courseRequests],
  );

  function updateField(event) {
    const { name, value } = event.target;
    setCourseForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setSuccessMessage("");
  }

  function startEditingCourse(course) {
    setEditingCourseId(getCourseId(course));
    setCourseForm(getInstructorCourseFormValues(course));
    setErrors({});
    setErrorMessage("");
    setSuccessMessage("");
    document
      .getElementById("instructor-course-form-title")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEditingCourse() {
    setEditingCourseId("");
    setCourseForm(EMPTY_COURSE);
    setErrors({});
    setSuccessMessage("");
  }

  async function handleToggleCourse(course) {
    const courseId = getCourseId(course);
    if (!courseId) return;
    const nextState = course.isActive === false;
    if (
      !window.confirm(
        nextState
          ? "Kích hoạt lại khóa học này?"
          : "Tạm ẩn khóa học này khỏi danh mục?",
      )
    ) {
      return;
    }

    setErrorMessage("");
    setSuccessMessage("");
    setPendingCourseId(courseId);
    try {
      await updateInstructorCourse(courseId, {
        isActive: nextState,
      });
      setSuccessMessage(
        nextState
          ? "Khóa học đã được kích hoạt lại."
          : "Khóa học đã được tạm ẩn.",
      );
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể cập nhật trạng thái khóa học."),
      );
      return;
    } finally {
      setPendingCourseId("");
    }

    try {
      await loadCourses(userId);
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(
          error,
          "Đã cập nhật trạng thái nhưng không thể tải lại khóa học.",
        ),
      );
    }
    try {
      const updatedRequests = await fetchInstructorCourseRequests();
      setCourseRequests(updatedRequests);
      setRequestError("");
    } catch (error) {
      setRequestError(
        getApiErrorMessage(
          error,
          "Không thể tải lại trạng thái xét duyệt.",
        ),
      );
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const validationErrors = validateInstructorCourse(courseForm);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const courseChanges = {
        title: courseForm.title.trim(),
        imageUrl: courseForm.imageUrl.trim(),
        description: courseForm.description.trim(),
        price: Number(courseForm.price),
        discount: Number(courseForm.discount),
        category: courseForm.category,
      };

      if (editingCourseId) {
        await updateInstructorCourse(editingCourseId, courseChanges);
        setSuccessMessage("Thông tin khóa học đã được cập nhật.");
        setEditingCourseId("");
      } else {
        await createInstructorCourse({
          ...courseChanges,
          isConfirmed: false,
          isDeleted: false,
          isActive: true,
        });
        setSuccessMessage("Khóa học đã được gửi và đang chờ duyệt.");
      }

      setCourseForm(EMPTY_COURSE);
      try {
        await loadCourses(userId);
      } catch (error) {
        setErrorMessage(
          getApiErrorMessage(
            error,
            "Đã lưu khóa học nhưng không thể tải lại danh sách.",
          ),
        );
      }
      try {
        const updatedRequests = await fetchInstructorCourseRequests();
        setCourseRequests(updatedRequests);
        setRequestError("");
      } catch (error) {
        setRequestError(
          getApiErrorMessage(
            error,
            "Không thể tải lại trạng thái xét duyệt.",
          ),
        );
      }
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể tạo khóa học. Vui lòng thử lại."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="instructor-courses-page">
      <header className="library-header">
        <Link className="library-header__brand" to="/">
          LMS
        </Link>
        <nav aria-label="Điều hướng chính" className="library-header__nav">
          <Link to="/courses">Khóa học</Link>
          <Link to="/profile">Tài khoản</Link>
        </nav>
      </header>

      <section className="library-content">
        <Link className="library-back" to="/profile">
          ← Hồ sơ
        </Link>
        {isLoading ? (
          <p aria-live="polite" className="library-state">
            Đang tải khóa học...
          </p>
        ) : !isInstructor ? (
          <div className="library-error" role="alert">
            <p>Chỉ tài khoản giảng viên mới có thể quản lý khóa học.</p>
            <Link to="/profile">Quay lại hồ sơ</Link>
          </div>
        ) : (
          <>
            <div className="library-title-row">
              <div>
                <p className="library-eyebrow">Không gian giảng viên</p>
                <h1>Quản lý khóa học</h1>
                <p className="library-description">
                  Tạo khóa học và theo dõi trạng thái duyệt của bạn.
                </p>
              </div>
              <span className="library-count">{courses.length} khóa học</span>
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
              aria-labelledby="instructor-course-form-title"
              className="instructor-course-form"
            >
                    <h2 id="instructor-course-form-title">
                      {editingCourseId ? "Chỉnh sửa khóa học" : "Tạo khóa học"}
                    </h2>
              <form onSubmit={handleSubmit}>
                <label>
                  Tên khóa học
                  <input
                    maxLength={120}
                    name="title"
                    onChange={updateField}
                    required
                    value={courseForm.title}
                  />
                  {errors.title && <span>{errors.title}</span>}
                </label>
                <label>
                  URL ảnh khóa học
                  <input
                    name="imageUrl"
                    onChange={updateField}
                    required
                    type="url"
                    value={courseForm.imageUrl}
                  />
                  {errors.imageUrl && <span>{errors.imageUrl}</span>}
                </label>
                <label className="instructor-course-form__wide">
                  Mô tả
                  <textarea
                    maxLength={2000}
                    name="description"
                    onChange={updateField}
                    required
                    rows={4}
                    value={courseForm.description}
                  />
                  {errors.description && <span>{errors.description}</span>}
                </label>
                <label>
                  Danh mục
                  <select
                    name="category"
                    onChange={updateField}
                    required
                    value={courseForm.category}
                  >
                    <option value="">Chọn danh mục</option>
                    {categories.map((category) => {
                      const categoryId = category.id ?? category._id;
                      return (
                        <option key={categoryId} value={categoryId}>
                          {category.name}
                        </option>
                      );
                    })}
                  </select>
                  {errors.category && <span>{errors.category}</span>}
                </label>
                <label>
                  Giá (VND)
                  <input
                    max="10000000"
                    min="1"
                    name="price"
                    onChange={updateField}
                    required
                    type="number"
                    value={courseForm.price}
                  />
                  {errors.price && <span>{errors.price}</span>}
                </label>
                <label>
                  Giảm giá (%)
                  <input
                    max="10"
                    min="0"
                    name="discount"
                    onChange={updateField}
                    required
                    type="number"
                    value={courseForm.discount}
                  />
                  {errors.discount && <span>{errors.discount}</span>}
                </label>
                <button
                  className="library-primary-link"
                  disabled={isSubmitting || categories.length === 0}
                  type="submit"
                >
                  {isSubmitting
                    ? "Đang lưu..."
                    : editingCourseId
                      ? "Lưu thay đổi"
                      : "Gửi khóa học để duyệt"}
                </button>
                {editingCourseId && (
                  <button
                    className="instructor-course-form__cancel"
                    onClick={cancelEditingCourse}
                    type="button"
                  >
                    Hủy chỉnh sửa
                  </button>
                )}
                {categories.length === 0 && (
                  <p className="instructor-course-form__hint">
                    Chưa có danh mục khả dụng để tạo khóa học.
                  </p>
                )}
              </form>
            </section>

            <section
              aria-labelledby="instructor-course-list-title"
              className="instructor-course-list"
            >
              <section
                aria-labelledby="instructor-request-list-title"
                className="instructor-course-requests"
              >
                <div className="instructor-course-requests__heading">
                  <div>
                    <p className="library-eyebrow">Trạng thái xét duyệt</p>
                    <h2 id="instructor-request-list-title">
                      Yêu cầu khóa học
                    </h2>
                  </div>
                  <span className="library-count">
                    {requestCounts.pending} đang chờ · {requestCounts.rejected}{" "}
                    cần chỉnh sửa
                  </span>
                </div>
                {requestError && (
                  <div className="library-error" role="alert">
                    <p>{requestError}</p>
                    <button
                      disabled={pendingCourseId !== ""}
                      onClick={async () => {
                        setRequestError("");
                        try {
                          const requests =
                            await fetchInstructorCourseRequests();
                          setCourseRequests(requests);
                        } catch (error) {
                          setRequestError(
                            getApiErrorMessage(
                              error,
                              "Không thể tải lại trạng thái xét duyệt.",
                            ),
                          );
                        }
                      }}
                      type="button"
                    >
                      Thử tải lại
                    </button>
                  </div>
                )}
                <div
                  aria-label="Lọc yêu cầu theo trạng thái"
                  className="instructor-course-filters"
                  role="group"
                >
                  {REQUEST_FILTERS.map(([value, label]) => (
                    <button
                      aria-pressed={requestFilter === value}
                      className={requestFilter === value ? "is-active" : ""}
                      key={value}
                      onClick={() => setRequestFilter(value)}
                      type="button"
                    >
                      {label}
                      {value !== "all" && (
                        <span className="instructor-course-filters__count">
                          {requestCounts[value]}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                {visibleRequests.length === 0 ? (
                  <div className="instructor-course-requests__empty">
                    <h3>
                      {courseRequests.length === 0
                        ? "Chưa có yêu cầu xét duyệt"
                        : "Không có yêu cầu phù hợp"}
                    </h3>
                    <p>
                      {courseRequests.length === 0
                        ? "Yêu cầu gửi đi sẽ xuất hiện tại đây."
                        : "Thử đổi trạng thái hoặc từ khóa tìm kiếm."}
                    </p>
                  </div>
                ) : (
                  <div className="instructor-course-requests__list">
                    {visibleRequests.map((request) => {
                      const requestId = getInstructorRequestId(request);
                      const course = request.course ?? {};
                      const requestStatus =
                        getInstructorRequestStatus(request);
                      const imageUrl = getSafeInstructorCourseImageUrl(
                        course.imageUrl,
                      );

                      return (
                        <article
                          className={`instructor-request-card instructor-request-card--${requestStatus}`}
                          key={requestId || course.title}
                        >
                          <div className="instructor-request-card__content">
                            <span
                              className={`instructor-course-status instructor-course-status--${requestStatus}`}
                            >
                              {requestStatus === "rejected"
                                ? "Cần chỉnh sửa"
                                : "Đang chờ duyệt"}
                            </span>
                            <h3>{course.title || "Khóa học"}</h3>
                            <p>
                              {course.category?.name || "Chưa phân loại"}
                            </p>
                            {requestStatus === "rejected" && (
                              <div className="instructor-request-card__feedback">
                                <p>
                                  <strong>Lý do:</strong>{" "}
                                  {request.reason || "Chưa có lý do cụ thể"}
                                </p>
                                <p>
                                  <strong>Ghi chú:</strong>{" "}
                                  {request.note || "Chưa có ghi chú"}
                                </p>
                              </div>
                            )}
                          </div>
                          {imageUrl && (
                            <img
                              alt=""
                              className="instructor-request-card__image"
                              loading="lazy"
                              src={imageUrl}
                            />
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="instructor-course-list__heading">
                <h2 id="instructor-course-list-title">Khóa học của tôi</h2>
                <label>
                  <span className="visually-hidden">Tìm khóa học</span>
                  <input
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Tìm khóa học"
                    type="search"
                    value={search}
                  />
                </label>
              </div>
              <div
                aria-label="Lọc khóa học theo trạng thái"
                className="instructor-course-filters"
                role="group"
              >
                {STATUS_FILTERS.map(([value, label]) => (
                  <button
                    aria-pressed={statusFilter === value}
                    className={statusFilter === value ? "is-active" : ""}
                    key={value}
                    onClick={() => setStatusFilter(value)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
              {visibleCourses.length === 0 ? (
                <div className="library-empty">
                  <h3>
                    {courses.length === 0
                      ? "Bạn chưa tạo khóa học nào"
                      : statusFilter !== "all" && !search.trim()
                        ? `Không có khóa học ${STATUS_LABELS[statusFilter]?.toLowerCase()}`
                        : "Không tìm thấy khóa học"}
                  </h3>
                  <p>
                    {courses.length === 0
                      ? "Dùng biểu mẫu phía trên để gửi khóa học đầu tiên."
                      : "Thử tìm bằng tên khóa học khác."}
                  </p>
                </div>
              ) : (
                <div className="library-grid">
                  {visibleCourses.map((course) => {
                    const courseId = getCourseId(course);
                    const status = getInstructorCourseStatus(course);

                    return (
                      <article
                        className="library-course-card"
                        key={courseId || course.title}
                      >
                        <div className="instructor-course-card__image">
                          {getSafeInstructorCourseImageUrl(course.imageUrl) ? (
                            <img
                              alt=""
                              loading="lazy"
                              src={getSafeInstructorCourseImageUrl(course.imageUrl)}
                            />
                          ) : (
                            <span aria-hidden="true">LMS</span>
                          )}
                        </div>
                        <div className="library-course-card__body">
                          <span
                            className={`instructor-course-status instructor-course-status--${status}`}
                          >
                            {STATUS_LABELS[status]}
                          </span>
                          <h3>{course.title || "Khóa học"}</h3>
                          <p>{course.category?.name || "Chưa phân loại"}</p>
                          {getInstructorCourseStatus(course) !== "pending" && (
                            <div className="instructor-course-card__actions">
                              <button
                                disabled={pendingCourseId === courseId}
                                onClick={() => startEditingCourse(course)}
                                type="button"
                              >
                                Chỉnh sửa
                              </button>
                              <Link
                                to={`/instructor/courses/${encodeURIComponent(courseId)}/curriculum`}
                              >
                                Quản lý giáo trình
                              </Link>
                              <button
                                disabled={pendingCourseId === courseId}
                                onClick={() => handleToggleCourse(course)}
                                type="button"
                              >
                                {pendingCourseId === courseId
                                  ? "Đang cập nhật..."
                                  : course.isActive === false
                                    ? "Kích hoạt lại"
                                    : "Tạm ẩn"}
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}

export default InstructorCoursesPage;
