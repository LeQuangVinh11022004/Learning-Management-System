import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  fetchCurrentUser,
  fetchEnrolledCourses,
} from "../../api/studentLibraryApi.js";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage.js";
import {
  findCompletedEnrollment,
  formatCertificateDate,
  getCertificateLearnerName,
} from "../../utils/courseCertificate.js";
import "./CourseCertificatePage.css";

function CourseCertificatePage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [certificate, setCertificate] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isCurrent = true;

    async function loadCertificate() {
      if (!window.localStorage.getItem("accessToken")) {
        navigate("/login", { replace: true });
        return;
      }

      setIsLoading(true);
      setErrorMessage("");

      try {
        const [user, enrollments] = await Promise.all([
          fetchCurrentUser(),
          fetchEnrolledCourses(),
        ]);
        if (!isCurrent) return;

        const enrollment = findCompletedEnrollment(enrollments, courseId);
        const course = enrollment?.course ?? enrollment;
        if (!enrollment || typeof course?.title !== "string" || !course.title.trim()) {
          setCertificate(null);
          setErrorMessage(
            "Chứng nhận chỉ dành cho khóa học bạn đã hoàn thành.",
          );
          return;
        }

        setCertificate({
          learnerName: getCertificateLearnerName(user),
          courseTitle: course.title.trim(),
          issuedDate: formatCertificateDate(new Date()),
        });
      } catch (error) {
        if (isCurrent) {
          setErrorMessage(
            getApiErrorMessage(error, "Không thể tải chứng nhận khóa học."),
          );
        }
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    }

    loadCertificate();
    return () => {
      isCurrent = false;
    };
  }, [courseId, navigate]);

  return (
    <main className="course-certificate-page">
      {isLoading ? (
        <p aria-live="polite" className="course-certificate-state">
          Đang tải chứng nhận...
        </p>
      ) : certificate ? (
        <>
          <div className="course-certificate-toolbar">
            <Link to="/my-courses">← Quay lại khóa học của tôi</Link>
            <button onClick={() => window.print()} type="button">
              In / Lưu PDF
            </button>
          </div>
          <article
            aria-labelledby="course-certificate-title"
            className="course-certificate"
          >
            <div className="course-certificate__inner">
              <p className="course-certificate__brand">LEARNING MANAGEMENT SYSTEM</p>
              <div aria-hidden="true" className="course-certificate__ornament">
                ✦
              </div>
              <h1 id="course-certificate-title">Chứng nhận hoàn thành</h1>
              <p className="course-certificate__intro">
                Chứng nhận rằng
              </p>
              <p className="course-certificate__learner">
                {certificate.learnerName}
              </p>
              <p className="course-certificate__intro">
                đã hoàn thành khóa học
              </p>
              <h2>{certificate.courseTitle}</h2>
              <div className="course-certificate__footer">
                <span>Ngày cấp: {certificate.issuedDate}</span>
                <span>Learning Management System</span>
              </div>
            </div>
          </article>
          <p className="course-certificate-note">
            Chọn “Lưu dưới dạng PDF” trong hộp thoại in của trình duyệt để tải
            chứng nhận.
          </p>
        </>
      ) : (
        <section className="course-certificate-unavailable">
          <h1>Chưa thể cấp chứng nhận</h1>
          <p role="alert">{errorMessage}</p>
          <Link to="/my-courses">Quay lại khóa học của tôi</Link>
        </section>
      )}
    </main>
  );
}

export default CourseCertificatePage;
