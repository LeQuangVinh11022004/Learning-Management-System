import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createCourseLesson,
  createCourseSection,
  deleteCourseLesson,
  fetchInstructorCourseById,
  fetchInstructorCourses,
} from "../../api/instructorCourseApi.js";
import { fetchCurrentUser } from "../../api/studentLibraryApi.js";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage.js";
import {
  validateCourseLesson,
  validateCourseSection,
} from "../../utils/instructorCourses.js";
import "../student/StudentLibraryPages.css";
import "./InstructorCoursesPage.css";
import "./InstructorCourseCurriculumPage.css";

const EMPTY_SECTION = { title: "", index: "" };
const EMPTY_LESSON = { title: "", description: "", videoUrl: "", index: "" };

function getId(item) {
  const id = item?.id ?? item?._id;
  return id == null ? "" : String(id);
}

function getSafeVideoUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}

function InstructorCourseCurriculumPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [sectionForm, setSectionForm] = useState(EMPTY_SECTION);
  const [lessonForms, setLessonForms] = useState({});
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadCourse = useCallback(async () => {
    const user = await fetchCurrentUser();
    const role = String(user.role ?? user.userRole ?? "").toLowerCase();
    if (role !== "instructor") {
      throw new Error("Chỉ tài khoản giảng viên mới có thể quản lý giáo trình.");
    }

    const instructorId = user.id ?? user._id;
    if (!instructorId) {
      throw new Error("Không tìm thấy mã tài khoản giảng viên.");
    }

    const ownedCourses = await fetchInstructorCourses(instructorId);
    const ownedCourse = ownedCourses.find(
      (item) => getId(item) === String(courseId),
    );
    if (!ownedCourse) {
      throw new Error("Không tìm thấy khóa học thuộc tài khoản của bạn.");
    }
    if (ownedCourse.isConfirmed !== true) {
      throw new Error("Chỉ có thể quản lý giáo trình sau khi khóa học được duyệt.");
    }

    return fetchInstructorCourseById(courseId);
  }, [courseId]);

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
        const details = await loadCourse();
        if (isCurrent) setCourse(details);
      } catch (error) {
        if (isCurrent) {
          setErrorMessage(
            getApiErrorMessage(error, "Không thể tải giáo trình khóa học."),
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
  }, [loadCourse, navigate]);

  async function refreshCourse() {
    const details = await fetchInstructorCourseById(courseId);
    setCourse(details);
  }

  function updateLessonField(sectionId, field, value, initialForm) {
    setLessonForms((current) => ({
      ...current,
      [sectionId]: { ...(current[sectionId] ?? initialForm), [field]: value },
    }));
    setErrors((current) => ({ ...current, [`${sectionId}-${field}`]: "" }));
  }

  async function handleAddSection(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    const sectionErrors = validateCourseSection(sectionForm);
    setErrors(sectionErrors);
    if (Object.keys(sectionErrors).length) return;

    setPendingAction("section");
    try {
      await createCourseSection({
        course: courseId,
        title: sectionForm.title.trim(),
        index: Number(sectionForm.index),
      });
      setSectionForm(EMPTY_SECTION);
      setSuccessMessage("Chương mới đã được thêm vào giáo trình.");
      try {
        await refreshCourse();
      } catch (error) {
        setErrorMessage(
          getApiErrorMessage(
            error,
            "Đã thêm chương nhưng không thể tải lại giáo trình.",
          ),
        );
      }
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể thêm chương. Vui lòng thử lại."),
      );
    } finally {
      setPendingAction("");
    }
  }

  async function handleAddLesson(event, section) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    const sectionId = getId(section);
    const lesson = lessonForms[sectionId] ?? EMPTY_LESSON;
    const lessonErrors = validateCourseLesson(lesson);
    setErrors(
      Object.fromEntries(
        Object.entries(lessonErrors).map(([field, message]) => [
          `${sectionId}-${field}`,
          message,
        ]),
      ),
    );
    if (Object.keys(lessonErrors).length) return;

    setPendingAction(sectionId);
    try {
      await createCourseLesson({
        ...lesson,
        title: lesson.title.trim(),
        description: lesson.description.trim(),
        index: Number(lesson.index),
        titleId: sectionId,
      });
      setLessonForms((current) => ({ ...current, [sectionId]: EMPTY_LESSON }));
      setSuccessMessage("Bài học đã được thêm vào chương.");
      try {
        await refreshCourse();
      } catch (error) {
        setErrorMessage(
          getApiErrorMessage(
            error,
            "Đã thêm bài học nhưng không thể tải lại giáo trình.",
          ),
        );
      }
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể thêm bài học. Vui lòng thử lại."),
      );
    } finally {
      setPendingAction("");
    }
  }

  async function handleDeleteLesson(lesson) {
    const lessonId = getId(lesson);
    if (!lessonId || !window.confirm(`Xóa bài học “${lesson.title}”?`)) return;

    setErrorMessage("");
    setSuccessMessage("");
    setPendingAction(lessonId);
    try {
      await deleteCourseLesson(lessonId);
      setSuccessMessage("Bài học đã được xóa.");
      try {
        await refreshCourse();
      } catch (error) {
        setErrorMessage(
          getApiErrorMessage(
            error,
            "Đã xóa bài học nhưng không thể tải lại giáo trình.",
          ),
        );
      }
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể xóa bài học. Vui lòng thử lại."),
      );
    } finally {
      setPendingAction("");
    }
  }

  const sections = Array.isArray(course?.titles) ? course.titles : [];

  return (
    <main className="instructor-courses-page">
      <header className="library-header">
        <Link className="library-header__brand" to="/">
          LMS
        </Link>
        <nav aria-label="Điều hướng chính" className="library-header__nav">
          <Link to="/courses">Khóa học</Link>
          <Link to="/instructor/courses">Quản lý khóa học</Link>
          <Link to="/profile">Tài khoản</Link>
        </nav>
      </header>

      <section className="library-content instructor-curriculum">
        <Link className="library-back" to="/instructor/courses">
          ← Danh sách khóa học
        </Link>
        {isLoading ? (
          <p aria-live="polite" className="library-state">
            Đang tải giáo trình...
          </p>
        ) : errorMessage && !course ? (
          <div className="library-error" role="alert">
            <p>{errorMessage}</p>
            <Link to="/instructor/courses">Quay lại danh sách khóa học</Link>
          </div>
        ) : course ? (
          <>
            <div className="library-title-row">
              <div>
                <p className="library-eyebrow">Giáo trình khóa học</p>
                <h1>{course.title || "Khóa học"}</h1>
                <p className="library-description">
                  Thêm chương và bài học vào nội dung khóa học.
                </p>
              </div>
              <span className="library-count">{sections.length} chương</span>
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
              aria-labelledby="new-section-title"
              className="instructor-curriculum__section"
            >
              <h2 id="new-section-title">Thêm chương</h2>
              <form onSubmit={handleAddSection}>
                <label>
                  Tên chương
                  <input
                    maxLength={120}
                    onChange={(event) =>
                      setSectionForm((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    required
                    value={sectionForm.title}
                  />
                  {errors.title && <span>{errors.title}</span>}
                </label>
                <label>
                  Thứ tự
                  <input
                    min="1"
                    onChange={(event) =>
                      setSectionForm((current) => ({
                        ...current,
                        index: event.target.value,
                      }))
                    }
                    required
                    type="number"
                    value={sectionForm.index}
                  />
                  {errors.index && <span>{errors.index}</span>}
                </label>
                <button
                  className="library-primary-link"
                  disabled={pendingAction !== ""}
                  type="submit"
                >
                  {pendingAction === "section" ? "Đang thêm..." : "Thêm chương"}
                </button>
              </form>
            </section>

            {sections.length === 0 ? (
              <div className="library-empty instructor-curriculum__empty">
                <h2>Chưa có chương nào</h2>
                <p>Thêm chương đầu tiên để bắt đầu xây dựng giáo trình.</p>
              </div>
            ) : (
              <div className="instructor-curriculum__sections">
                {sections.map((section, sectionIndex) => {
                  const sectionId = getId(section);
                  const lessons = Array.isArray(section.lessons)
                    ? section.lessons.filter(
                        (lesson) => lesson.isDeleted !== true,
                      )
                    : [];
                  const lessonForm =
                    lessonForms[sectionId] ?? {
                      ...EMPTY_LESSON,
                      index: String(lessons.length + 1),
                    };

                  return (
                    <section
                      aria-labelledby={`section-${sectionId}`}
                      className="instructor-curriculum__section"
                      key={sectionId || sectionIndex}
                    >
                      <div className="instructor-curriculum__section-heading">
                        <div>
                          <p className="library-eyebrow">
                            Chương {section.index ?? sectionIndex + 1}
                          </p>
                          <h2 id={`section-${sectionId}`}>
                            {section.title || "Chương"}
                          </h2>
                        </div>
                        <span className="library-count">
                          {lessons.length} bài học
                        </span>
                      </div>

                      {lessons.length > 0 ? (
                        <ol className="instructor-curriculum__lessons">
                          {lessons.map((lesson, lessonIndex) => {
                            const lessonId = getId(lesson);
                            return (
                              <li key={lessonId || lessonIndex}>
                                <div>
                                  <strong>
                                    {lesson.index ?? lessonIndex + 1}.{" "}
                                    {lesson.title}
                                  </strong>
                                  <p>{lesson.description}</p>
                                  {getSafeVideoUrl(lesson.videoUrl) ? (
                                    <a
                                      href={getSafeVideoUrl(lesson.videoUrl)}
                                      rel="noreferrer"
                                      target="_blank"
                                    >
                                      Mở video bài học
                                    </a>
                                  ) : (
                                    <span>Liên kết video không hợp lệ</span>
                                  )}
                                </div>
                                <button
                                  className="instructor-curriculum__delete"
                                  disabled={pendingAction !== ""}
                                  onClick={() => handleDeleteLesson(lesson)}
                                  type="button"
                                >
                                  {pendingAction === lessonId
                                    ? "Đang xóa..."
                                    : "Xóa"}
                                </button>
                              </li>
                            );
                          })}
                        </ol>
                      ) : (
                        <p className="instructor-curriculum__no-lessons">
                          Chương chưa có bài học.
                        </p>
                      )}

                      <details className="instructor-curriculum__add-lesson">
                        <summary>Thêm bài học vào chương</summary>
                        <form onSubmit={(event) => handleAddLesson(event, section)}>
                          <label>
                            Tên bài học
                            <input
                              maxLength={120}
                              onChange={(event) =>
                                updateLessonField(
                                  sectionId,
                                  "title",
                                  event.target.value,
                                  lessonForm,
                                )
                              }
                              required
                              value={lessonForm.title}
                            />
                            {errors[`${sectionId}-title`] && (
                              <span>{errors[`${sectionId}-title`]}</span>
                            )}
                          </label>
                          <label>
                            Mô tả
                            <textarea
                              maxLength={1000}
                              onChange={(event) =>
                                updateLessonField(
                                  sectionId,
                                  "description",
                                  event.target.value,
                                  lessonForm,
                                )
                              }
                              required
                              rows={2}
                              value={lessonForm.description}
                            />
                            {errors[`${sectionId}-description`] && (
                              <span>{errors[`${sectionId}-description`]}</span>
                            )}
                          </label>
                          <label>
                            URL video (HTTP/HTTPS)
                            <input
                              onChange={(event) =>
                                updateLessonField(
                                  sectionId,
                                  "videoUrl",
                                  event.target.value,
                                  lessonForm,
                                )
                              }
                              required
                              type="url"
                              value={lessonForm.videoUrl}
                            />
                            {errors[`${sectionId}-videoUrl`] && (
                              <span>{errors[`${sectionId}-videoUrl`]}</span>
                            )}
                          </label>
                          <label>
                            Thứ tự
                            <input
                              min="1"
                              onChange={(event) =>
                                updateLessonField(
                                  sectionId,
                                  "index",
                                  event.target.value,
                                  lessonForm,
                                )
                              }
                              required
                              type="number"
                              value={lessonForm.index}
                            />
                            {errors[`${sectionId}-index`] && (
                              <span>{errors[`${sectionId}-index`]}</span>
                            )}
                          </label>
                          <button
                            className="library-primary-link"
                            disabled={pendingAction !== ""}
                            type="submit"
                          >
                            {pendingAction === sectionId
                              ? "Đang thêm..."
                              : "Thêm bài học"}
                          </button>
                        </form>
                      </details>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        ) : null}
      </section>
    </main>
  );
}

export default InstructorCourseCurriculumPage;
