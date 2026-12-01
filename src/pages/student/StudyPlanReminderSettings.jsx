import { useEffect, useState } from "react";
import {
  DEFAULT_REMINDER_MINUTES_BEFORE,
  getPendingLearningPlanReminders,
  getSessionReminderDate,
  markLearningPlanReminderSent,
} from "../../utils/learningPlanReminders.js";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage.js";

const REMINDER_CHECK_INTERVAL_MS = 30000;

function getNotificationPermission() {
  return typeof window.Notification === "undefined"
    ? "unsupported"
    : window.Notification.permission;
}

function StudyPlanReminderSettings({ plan, userId, onEnabledChange }) {
  const [permission, setPermission] = useState(getNotificationPermission);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (
      !plan.remindersEnabled ||
      permission !== "granted" ||
      !userId ||
      typeof window.Notification === "undefined"
    ) {
      return undefined;
    }

    let isActive = true;
    function checkForReminders() {
      try {
        const dueReminders = getPendingLearningPlanReminders(
          window.localStorage,
          userId,
          plan.sessions,
          new Date(),
          DEFAULT_REMINDER_MINUTES_BEFORE,
        );

        for (const reminder of dueReminders) {
          if (!isActive) return;

          const notification = new window.Notification(
            "Sắp đến giờ học",
            {
              body: `${reminder.courseTitle} · Bắt đầu lúc ${getSessionReminderDate(reminder)}`,
              tag: `learning-plan-${reminder.key}`,
            },
          );
          notification.onclick = () => {
            window.focus();
            notification.close();
          };
          markLearningPlanReminderSent(
            window.localStorage,
            userId,
            reminder,
          );
        }

        setErrorMessage("");
      } catch (error) {
        setErrorMessage(
          getApiErrorMessage(error, "Không thể kiểm tra nhắc lịch học."),
        );
      }
    }

    checkForReminders();
    const intervalId = window.setInterval(
      checkForReminders,
      REMINDER_CHECK_INTERVAL_MS,
    );

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
    };
  }, [permission, plan.remindersEnabled, plan.sessions, userId]);

  async function enableReminders() {
    setErrorMessage("");
    if (typeof window.Notification === "undefined") {
      setPermission("unsupported");
      setErrorMessage("Trình duyệt này không hỗ trợ thông báo.");
      return;
    }

    try {
      const nextPermission =
        window.Notification.permission === "default"
          ? await window.Notification.requestPermission()
          : window.Notification.permission;
      setPermission(nextPermission);

      if (nextPermission !== "granted") {
        setErrorMessage(
          nextPermission === "denied"
            ? "Thông báo đang bị chặn. Hãy cho phép trong cài đặt trình duyệt."
            : "Bạn chưa cấp quyền gửi thông báo.",
        );
        return;
      }

      if (!onEnabledChange(true)) {
        setErrorMessage("Không thể lưu cài đặt nhắc lịch.");
      }
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể bật thông báo trình duyệt."),
      );
    }
  }

  function disableReminders() {
    setErrorMessage("");
    if (!onEnabledChange(false)) {
      setErrorMessage("Không thể lưu cài đặt nhắc lịch.");
    }
  }

  return (
    <section
      aria-labelledby="study-plan-reminders-title"
      className="study-plan__reminders"
    >
      <div>
        <p className="library-eyebrow">Nhắc lịch</p>
        <h3 id="study-plan-reminders-title">Thông báo phiên học</h3>
        <p>
          Nhắc trước {DEFAULT_REMINDER_MINUTES_BEFORE} phút khi dashboard đang
          mở.
        </p>
      </div>
      {plan.remindersEnabled ? (
        <button onClick={disableReminders} type="button">
          Tắt nhắc lịch
        </button>
      ) : (
        <button
          disabled={permission === "unsupported"}
          onClick={enableReminders}
          type="button"
        >
          Bật nhắc lịch
        </button>
      )}
      {permission === "unsupported" && (
        <p className="study-plan__reminders-status">
          Trình duyệt này không hỗ trợ thông báo.
        </p>
      )}
      {errorMessage && (
        <p className="study-plan__reminders-error" role="alert">
          {errorMessage}
        </p>
      )}
      {plan.remindersEnabled && permission === "granted" && !errorMessage && (
        <p aria-live="polite" className="study-plan__reminders-status">
          Nhắc lịch đang bật trên thiết bị này.
        </p>
      )}
    </section>
  );
}

export default StudyPlanReminderSettings;
