import api from "./api.js";

function getTransactionPage(response) {
  const payload = response.data?.data ?? response.data;
  const transactions = Array.isArray(payload)
    ? payload
    : payload?.results ?? payload?.transactions;

  if (!Array.isArray(transactions)) {
    throw new Error("Dữ liệu giao dịch từ máy chủ không hợp lệ.");
  }

  return {
    transactions,
    totalPages: Number.isInteger(payload?.totalPages)
      ? Math.max(payload.totalPages, 1)
      : 1,
  };
}

export async function fetchMyTransactions() {
  const transactions = [];
  let page = 1;
  let totalPages = 1;

  do {
    const response = await api.get("/transactions/me", { params: { page } });
    const result = getTransactionPage(response);
    transactions.push(...result.transactions);
    totalPages = result.totalPages;
    page += 1;
  } while (page <= totalPages);

  return transactions;
}

export async function createWalletDeposit(amount, returnUrl) {
  if (!Number.isInteger(amount) || amount < 10000 || amount > 10000000) {
    throw new Error("Số tiền nạp phải từ 10.000 đến 10.000.000 VND.");
  }
  if (typeof returnUrl !== "string" || !returnUrl.trim()) {
    throw new Error("Thiếu đường dẫn quay lại sau khi thanh toán.");
  }

  const response = await api.post("/balance/deposit", { amount, returnUrl });
  return response.data?.data ?? response.data;
}

export async function withdrawWallet(amount) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Số tiền rút phải là số nguyên dương.");
  }

  const response = await api.post("/balance/withdraw", { amount });
  return response.data?.data ?? response.data;
}
