export const WALLET_DEPOSIT_MIN = 10000;
export const WALLET_DEPOSIT_MAX = 10000000;

export function validateWalletDepositAmount(value) {
  const amount = Number(value);
  if (
    !Number.isInteger(amount) ||
    amount < WALLET_DEPOSIT_MIN ||
    amount > WALLET_DEPOSIT_MAX
  ) {
    return "Số tiền nạp phải là số nguyên từ 10.000 đến 10.000.000 VND.";
  }
  return "";
}

export function validateWalletWithdrawalAmount(value, balance) {
  const amount = Number(value);
  const availableBalance = Number(balance);

  if (!Number.isInteger(amount) || amount <= 0) {
    return "Số tiền rút phải là số nguyên dương.";
  }
  if (!Number.isFinite(availableBalance) || availableBalance < 0) {
    return "Không thể xác định số dư hiện tại.";
  }
  if (amount > availableBalance) {
    return "Số dư không đủ để thực hiện giao dịch này.";
  }
  return "";
}

export function getSafePaymentUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";

  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export function filterTransactions(
  transactions,
  { search = "", status = "all", sortOrder = "newest" } = {},
) {
  const query = search.trim().toLocaleLowerCase("vi");
  return transactions
    .filter((transaction) => {
      const matchesStatus =
        status === "all" || transaction.status === status;
      const matchesSearch = [
        transaction.code,
        transaction.type,
        transaction.status,
      ].some((value) =>
        String(value ?? "").toLocaleLowerCase("vi").includes(query),
      );
      return matchesStatus && matchesSearch;
    })
    .sort((first, second) => {
      const firstDate = Date.parse(first.createdAt);
      const secondDate = Date.parse(second.createdAt);
      const validFirst = Number.isFinite(firstDate) ? firstDate : 0;
      const validSecond = Number.isFinite(secondDate) ? secondDate : 0;
      return sortOrder === "oldest"
        ? validFirst - validSecond
        : validSecond - validFirst;
    });
}

export function formatWalletCurrency(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Không xác định";

  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTransactionAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Không xác định";

  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount / 100);
}

export function formatTransactionDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ngày không hợp lệ";

  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function getTransactionStatusLabel(status) {
  switch (status) {
    case "Completed":
      return "Thành công";
    case "On Hold":
      return "Đang xử lý";
    case "Cancelled":
      return "Đã hủy";
    default:
      return status || "Không xác định";
  }
}
