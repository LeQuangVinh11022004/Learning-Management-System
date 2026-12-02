function getCourse(request) {
  return request?.course ?? {};
}

export function getInstructorRequestId(request) {
  const id = request?.id ?? request?._id;
  return id == null ? "" : String(id);
}

export function getInstructorRequestStatus(request) {
  const status = String(request?.status ?? "").toLowerCase();
  if (status === "rejected" || Boolean(request?.reason?.trim?.())) {
    return "rejected";
  }
  return "pending";
}

export function filterInstructorCourseRequests(
  requests,
  { search = "", status = "all" } = {},
) {
  const query = search.trim().toLocaleLowerCase("vi");

  return requests.filter((request) => {
    const requestStatus = getInstructorRequestStatus(request);
    if (status !== "all" && status !== requestStatus) return false;
    if (!query) return true;

    const course = getCourse(request);
    const fields = [
      course.title,
      course.description,
      course.category?.name,
      request.reason,
      request.note,
    ];
    return fields.some((field) =>
      String(field ?? "").toLocaleLowerCase("vi").includes(query),
    );
  });
}

export function getInstructorRequestCounts(requests) {
  return requests.reduce(
    (counts, request) => {
      counts[getInstructorRequestStatus(request)] += 1;
      counts.all += 1;
      return counts;
    },
    { all: 0, pending: 0, rejected: 0 },
  );
}

export function getSafeInstructorCourseImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";

  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}
