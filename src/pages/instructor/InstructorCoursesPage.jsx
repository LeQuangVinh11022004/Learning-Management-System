import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  createInstructorCourse,
  fetchInstructorCourseCategories,
  fetchInstructorCourses,
} from "../../api/instructorCourseApi.js";
import { fetchCurrentUser } from "../../api/studentLibraryApi.js";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage.js";
import {
  getInstructorCourseStatus,
  validateInstructorCourse,
} from "../../utils/instructorCourses.js";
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

function getCourseId(course) {
  const id = course?.id ?? course?._id;
  return id == null ? "" : String(id);
}

function InstructorCoursesPage() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState("");
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE);
  const [errors, setErrors] = useState({});
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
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
        const [instructorCourses, courseCategories] = await Promise.all([
          fetchInstructorCourses(id),
          fetchInstructorCourseCategories(),
        ]);
        if (!isCurrent) return;

        setCourses(instructorCourses);
        setCategories(
          courseCategories.filter((category) => category.isDeleted !== true),
        );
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

  const visibleCourses = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("vi");
    if (!query) return courses;

    return courses.filter((course) =>
      (course.title ?? "").toLocaleLowerCase("vi").includes(query),
    );
  }, [courses, search]);

  function updateField(event) {
    const { name, value } = event.target;
    setCourseForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setSuccessMessage("");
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
      await createInstructorCourse({
        title: courseForm.title.trim(),
        imageUrl: courseForm.imageUrl.trim(),
        description: courseForm.description.trim(),
        price: Number(courseForm.price),
        discount: Number(courseForm.discount),
        category: courseForm.category,
        isConfirmed: false,
        isDeleted: false,
        isActive: true,
      });

      setCourseForm(EMPTY_COURSE);
      setSuccessMessage("Khóa học đã được gửi và đang chờ duyệt.");
      try {
        await loadCourses(userId);
      } catch (error) {
        setErrorMessage(
          getApiErrorMessage(
            error,
            "Đã gửi khóa học nhưng không thể tải lại danh sách.",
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
              <h2 id="instructor-course-form-title">Tạo khóa học</h2>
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
                  {isSubmitting ? "Đang gửi..." : "Gửi khóa học để duyệt"}
                </button>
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
              {visibleCourses.length === 0 ? (
                <div className="library-empty">
                  <h3>
                    {courses.length === 0
                      ? "Bạn chưa tạo khóa học nào"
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
                          {course.imageUrl ? (
                            <img alt="" loading="lazy" src={course.imageUrl} />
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
