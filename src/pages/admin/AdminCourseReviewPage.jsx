import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  approveCourseRequest,
  fetchPendingCourseRequests,
  rejectCourseRequest,
} from "../../api/adminCourseApi.js";
import { fetchCurrentUser } from "../../api/studentLibraryApi.js";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage.js";
import {
  COURSE_REJECTION_REASONS,
  filterCourseRequests,
  getCourseRequestId,
  getCourseRequestInstructorName,
  getSafeCourseImageUrl,
  validateCourseRejection,
} from "../../utils/adminCourseReview.js";
import "../student/StudentLibraryPages.css";
import "./AdminCourseReviewPage.css";

const PAGE_SIZE = 6;

function AdminCourseReviewPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pendingRequestId, setPendingRequestId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [rejectingRequest, setRejectingRequest] = useState(null);
  const [rejection, setRejection] = useState({ reason: "", note: "" });
  const [rejectionErrors, setRejectionErrors] = useState({});

  const loadRequests = useCallback(async () => {
    const result = await fetchPendingCourseRequests();
    setRequests(result);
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
        const result = await fetchPendingCourseRequests();
        if (!isCurrent) return;
        setRequests(result);
      } catch (error) {
        if (isCurrent) {
          setErrorMessage(
            getApiErrorMessage(
              error,
              "Không thể tải danh sách yêu cầu duyệt khóa học.",
            ),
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

  const filteredRequests = useMemo(
    () => filterCourseRequests(requests, search),
    [requests, search],
  );
  const totalPages = Math.ceil(filteredRequests.length / PAGE_SIZE);
  const visibleRequests = filteredRequests.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );

  useEffect(() => {
    if (totalPages === 0 && page !== 1) {
      setPage(1);
    } else if (totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  function updateSearch(event) {
    setSearch(event.target.value);
    setPage(1);
  }

  async function handleApprove(request) {
    const requestId = getCourseRequestId(request);
    if (!requestId || !window.confirm("Duyệt và xuất bản khóa học này?")) {
      return;
    }

    setPendingRequestId(requestId);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      await approveCourseRequest(requestId);
      setRequests((current) =>
        current.filter((item) => getCourseRequestId(item) !== requestId),
      );
      setSuccessMessage("Khóa học đã được duyệt.");
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể duyệt khóa học. Vui lòng thử lại."),
      );
    } finally {
      setPendingRequestId("");
    }
  }

  function openRejectDialog(request) {
    setRejectingRequest(request);
    setRejection({ reason: "", note: "" });
    setRejectionErrors({});
    setErrorMessage("");
  }

  function closeRejectDialog() {
    if (pendingRequestId) return;
    setRejectingRequest(null);
    setRejection({ reason: "", note: "" });
    setRejectionErrors({});
  }

  async function handleReject(event) {
    event.preventDefault();
    if (!rejectingRequest) return;

    const validationErrors = validateCourseRejection(rejection);
    setRejectionErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    const requestId = getCourseRequestId(rejectingRequest);
    setPendingRequestId(requestId);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      await rejectCourseRequest(requestId, {
        reason: rejection.reason,
        note: rejection.note.trim(),
      });
      setRequests((current) =>
        current.filter((item) => getCourseRequestId(item) !== requestId),
      );
      setSuccessMessage("Yêu cầu khóa học đã bị từ chối.");
      setRejectingRequest(null);
      setRejection({ reason: "", note: "" });
      setRejectionErrors({});
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(
          error,
          "Không thể từ chối khóa học. Vui lòng thử lại.",
        ),
      );
    } finally {
      setPendingRequestId("");
    }
  }

  return (
    <main className="admin-course-review-page">
      <header className="library-header">
        <Link className="library-header__brand" to="/">
          LMS
        </Link>
        <nav aria-label="Điều hướng chính" className="library-header__nav">
          <Link to="/courses">Khóa học</Link>
          <Link to="/admin/categories">Quản lý danh mục</Link>
          <Link to="/profile">Tài khoản</Link>
        </nav>
      </header>

      <section className="library-content">
        <Link className="library-back" to="/profile">
          ← Hồ sơ
        </Link>
        {isLoading ? (
          <p aria-live="polite" className="library-state">
            Đang tải yêu cầu duyệt...
          </p>
        ) : !isAdmin ? (
          <div className="library-error" role="alert">
            <p>Chỉ tài khoản quản trị viên mới có thể duyệt khóa học.</p>
            <Link to="/profile">Quay lại hồ sơ</Link>
          </div>
        ) : (
          <>
            <div className="library-title-row">
              <div>
                <p className="library-eyebrow">Không gian quản trị</p>
                <h1>Duyệt khóa học</h1>
                <p className="library-description">
                  Kiểm tra nội dung trước khi khóa học được xuất bản.
                </p>
              </div>
              <span className="library-count">
                {requests.length} đang chờ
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

            <label className="admin-course-review__search">
              <span className="visually-hidden">
                Tìm yêu cầu theo khóa học hoặc giảng viên
              </span>
              <input
                onChange={updateSearch}
                placeholder="Tìm khóa học, mô tả, tên hoặc email giảng viên"
                type="search"
                value={search}
              />
            </label>

            {visibleRequests.length === 0 ? (
              <div className="library-empty admin-course-review__empty">
                <h2>
                  {requests.length === 0
                    ? "Không có khóa học chờ duyệt"
                    : "Không tìm thấy yêu cầu"}
                </h2>
                <p>
                  {requests.length === 0
                    ? "Các yêu cầu mới sẽ xuất hiện tại đây."
                    : "Thử đổi từ khóa tìm kiếm."}
                </p>
                {requests.length > 0 && (
                  <button
                    className="library-primary-link"
                    onClick={() => setSearch("")}
                    type="button"
                  >
                    Xóa tìm kiếm
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="admin-course-review__list">
                  {visibleRequests.map((request) => {
                    const requestId = getCourseRequestId(request);
                    const course = request.course ?? {};
                    const instructor = request.instructor ?? {};
                    const imageUrl = getSafeCourseImageUrl(course.imageUrl);

                    return (
                      <article
                        className="admin-course-review-card"
                        key={requestId || course.title}
                      >
                        <div className="admin-course-review-card__image">
                          {imageUrl ? (
                            <img alt="" loading="lazy" src={imageUrl} />
                          ) : (
                            <span aria-hidden="true">LMS</span>
                          )}
                        </div>
                        <div className="admin-course-review-card__content">
                          <div className="admin-course-review-card__heading">
                            <div>
                              <p className="library-eyebrow">
                                {course.category?.name || "Khóa học"}
                              </p>
                              <h2>{course.title || "Chưa có tên khóa học"}</h2>
                            </div>
                            <span className="admin-course-review__pending">
                              Chờ duyệt
                            </span>
                          </div>
                          <p className="admin-course-review-card__description">
                            {course.description || "Chưa có mô tả."}
                          </p>
                          <dl className="admin-course-review-card__details">
                            <div>
                              <dt>Giảng viên</dt>
                              <dd>{getCourseRequestInstructorName(request)}</dd>
                            </div>
                            <div>
                              <dt>Email</dt>
                              <dd>{instructor.email || "Chưa có email"}</dd>
                            </div>
                            <div>
                              <dt>Giá</dt>
                              <dd>
                                {Number.isFinite(Number(course.price))
                                  ? `${Number(course.price).toLocaleString("vi-VN")} ₫`
                                  : "Chưa có giá"}
                              </dd>
                            </div>
                            <div>
                              <dt>Giảm giá</dt>
                              <dd>{Number(course.discount) || 0}%</dd>
                            </div>
                          </dl>
                          {imageUrl && (
                            <a
                              className="admin-course-review-card__image-link"
                              href={imageUrl}
                              rel="noreferrer"
                              target="_blank"
                            >
                              Mở ảnh khóa học
                            </a>
                          )}
                          <div className="admin-course-review-card__actions">
                            <button
                              className="admin-course-review__approve"
                              disabled={pendingRequestId === requestId}
                              onClick={() => handleApprove(request)}
                              type="button"
                            >
                              {pendingRequestId === requestId
                                ? "Đang xử lý..."
                                : "Duyệt khóa học"}
                            </button>
                            <button
                              className="admin-course-review__reject"
                              disabled={pendingRequestId !== ""}
                              onClick={() => openRejectDialog(request)}
                              type="button"
                            >
                              Từ chối
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {totalPages > 1 && (
                  <nav
                    aria-label="Phân trang yêu cầu duyệt"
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
              </>
            )}

            <button
              className="admin-course-review__refresh"
              disabled={Boolean(pendingRequestId)}
              onClick={async () => {
                setErrorMessage("");
                try {
                  await loadRequests();
                } catch (error) {
                  setErrorMessage(
                    getApiErrorMessage(
                      error,
                      "Không thể tải lại yêu cầu duyệt.",
                    ),
                  );
                }
              }}
              type="button"
            >
              Làm mới danh sách
            </button>
          </>
        )}
      </section>

      {rejectingRequest && (
        <div className="admin-course-rejection-overlay">
          <section
            aria-labelledby="admin-course-rejection-title"
            aria-modal="true"
            className="admin-course-rejection-dialog"
            role="dialog"
          >
            <button
              aria-label="Đóng"
              className="admin-course-rejection-dialog__close"
              disabled={Boolean(pendingRequestId)}
              onClick={closeRejectDialog}
              type="button"
            >
              ×
            </button>
            <p className="library-eyebrow">Phản hồi giảng viên</p>
            <h2 id="admin-course-rejection-title">Từ chối khóa học</h2>
            <p>
              {rejectingRequest.course?.title || "Khóa học"} sẽ được chuyển về
              trạng thái cần chỉnh sửa.
            </p>
            <form onSubmit={handleReject}>
              <label>
                Lý do
                <select
                  onChange={(event) => {
                    setRejection((current) => ({
                      ...current,
                      reason: event.target.value,
                    }));
                    setRejectionErrors((current) => ({
                      ...current,
                      reason: "",
                    }));
                  }}
                  required
                  value={rejection.reason}
                >
                  <option value="">Chọn lý do</option>
                  {COURSE_REJECTION_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
                {rejectionErrors.reason && (
                  <span>{rejectionErrors.reason}</span>
                )}
              </label>
              <label>
                Ghi chú cho giảng viên
                <textarea
                  maxLength={500}
                  onChange={(event) => {
                    setRejection((current) => ({
                      ...current,
                      note: event.target.value,
                    }));
                    setRejectionErrors((current) => ({
                      ...current,
                      note: "",
                    }));
                  }}
                  required
                  rows={4}
                  value={rejection.note}
                />
                <small>{rejection.note.length}/500</small>
                {rejectionErrors.note && <span>{rejectionErrors.note}</span>}
              </label>
              <div className="admin-course-rejection-dialog__actions">
                <button
                  className="admin-course-rejection-dialog__cancel"
                  disabled={Boolean(pendingRequestId)}
                  onClick={closeRejectDialog}
                  type="button"
                >
                  Hủy
                </button>
                <button
                  className="admin-course-review__reject"
                  disabled={Boolean(pendingRequestId)}
                  type="submit"
                >
                  {pendingRequestId ? "Đang gửi..." : "Xác nhận từ chối"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default AdminCourseReviewPage;
