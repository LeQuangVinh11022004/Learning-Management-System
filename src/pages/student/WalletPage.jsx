import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { fetchCurrentUser } from "../../api/studentLibraryApi.js";
import { createWalletDeposit, fetchMyTransactions } from "../../api/walletApi.js";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage.js";
import {
  filterTransactions,
  formatTransactionAmount,
  formatTransactionDate,
  formatWalletCurrency,
  getSafePaymentUrl,
  getTransactionStatusLabel,
  validateWalletDepositAmount,
  WALLET_DEPOSIT_MAX,
  WALLET_DEPOSIT_MIN,
} from "../../utils/wallet.js";
import "./StudentLibraryPages.css";
import "./WalletPage.css";

const PAGE_SIZE = 8;
const TRANSACTION_STATUSES = [
  ["all", "Tất cả trạng thái"],
  ["Completed", "Thành công"],
  ["On Hold", "Đang xử lý"],
  ["Cancelled", "Đã hủy"],
];

function getTransactionId(transaction, index) {
  const id = transaction.id ?? transaction._id ?? transaction.code;
  return id == null ? `transaction-${index}` : String(id);
}

function WalletPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [user, setUser] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [amount, setAmount] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [transactionError, setTransactionError] = useState("");
  const [depositError, setDepositError] = useState("");

  const loadWallet = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    setTransactionError("");

    try {
      const currentUser = await fetchCurrentUser();
      const role = String(
        currentUser.role ?? currentUser.userRole ?? "",
      ).toLowerCase();
      if (role !== "student") {
        setUser(currentUser);
        setTransactions([]);
        setErrorMessage("Ví và giao dịch chỉ dành cho tài khoản học viên.");
        return;
      }

      setUser(currentUser);
      try {
        const history = await fetchMyTransactions();
        setTransactions(history);
      } catch (error) {
        setTransactionError(
          getApiErrorMessage(error, "Không thể tải lịch sử giao dịch."),
        );
      }
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Không thể tải thông tin ví."),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!window.localStorage.getItem("accessToken")) {
      navigate("/login", { replace: true });
      return;
    }
    loadWallet();
  }, [loadWallet, navigate]);

  const filteredTransactions = useMemo(
    () => filterTransactions(transactions, { search, status, sortOrder }),
    [transactions, search, status, sortOrder],
  );
  const totalPages = Math.ceil(filteredTransactions.length / PAGE_SIZE);
  const visibleTransactions = filteredTransactions.slice(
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

  async function handleDeposit(event) {
    event.preventDefault();
    setDepositError("");

    const amountError = validateWalletDepositAmount(amount);
    if (amountError) {
      setDepositError(amountError);
      return;
    }

    setIsSubmitting(true);
    try {
      const returnUrl = new URL("/wallet?payment=return", window.location.origin)
        .toString();
      const result = await createWalletDeposit(Number(amount), returnUrl);
      const paymentUrl = getSafePaymentUrl(result?.paymentUrl);
      if (!paymentUrl) {
        throw new Error(
          "Cổng thanh toán không trả về đường dẫn HTTPS hợp lệ.",
        );
      }

      window.location.assign(paymentUrl);
    } catch (error) {
      setDepositError(
        getApiErrorMessage(error, "Không thể bắt đầu giao dịch nạp tiền."),
      );
      setIsSubmitting(false);
    }
  }

  const isPaymentReturn = searchParams.get("payment") === "return";

  return (
    <main className="library-page wallet-page">
      <header className="library-header">
        <Link className="library-header__brand" to="/">
          LMS
        </Link>
        <nav aria-label="Điều hướng chính" className="library-header__nav">
          <Link to="/courses">Khóa học</Link>
          <Link to="/learning-dashboard">Tổng quan học tập</Link>
          <Link to="/my-courses">Khóa học của tôi</Link>
          <Link to="/my-transactions">Giao dịch</Link>
          <Link to="/profile">Tài khoản</Link>
        </nav>
      </header>

      <section className="library-content">
        <Link className="library-back" to="/profile">
          ← Hồ sơ
        </Link>

        {isPaymentReturn && (
          <div className="wallet-payment-return" role="status">
            Bạn đã quay lại từ cổng thanh toán. Trạng thái chỉ được xác nhận
            trong lịch sử giao dịch sau khi máy chủ cập nhật.
          </div>
        )}

        {isLoading ? (
          <p aria-live="polite" className="library-state">
            Đang tải ví...
          </p>
        ) : errorMessage ? (
          <div className="library-error" role="alert">
            <p>{errorMessage}</p>
            <button onClick={loadWallet} type="button">
              Thử tải lại
            </button>
          </div>
        ) : (
          <>
            <div className="library-title-row">
              <div>
                <p className="library-eyebrow">Tài khoản học viên</p>
                <h1>Ví và giao dịch</h1>
                <p className="library-description">
                  Kiểm tra số dư, nạp tiền và tra cứu các giao dịch gần đây.
                </p>
              </div>
              <span className="wallet-balance">
                Số dư <strong>{formatWalletCurrency(user?.balance)}</strong>
              </span>
            </div>

            <section
              aria-labelledby="wallet-deposit-title"
              className="wallet-deposit"
            >
              <div>
                <p className="library-eyebrow">Nạp tiền vào ví</p>
                <h2 id="wallet-deposit-title">Chọn số tiền cần nạp</h2>
                <p>
                  Mức nạp từ{" "}
                  {formatWalletCurrency(WALLET_DEPOSIT_MIN)} đến{" "}
                  {formatWalletCurrency(WALLET_DEPOSIT_MAX)}. Bạn sẽ được
                  chuyển đến cổng thanh toán để xác nhận giao dịch.
                </p>
              </div>
              <form onSubmit={handleDeposit}>
                <label>
                  Số tiền (VND)
                  <input
                    inputMode="numeric"
                    max={WALLET_DEPOSIT_MAX}
                    min={WALLET_DEPOSIT_MIN}
                    onChange={(event) => {
                      setAmount(event.target.value.replace(/\D/g, ""));
                      setDepositError("");
                    }}
                    placeholder="Ví dụ: 100000"
                    required
                    type="text"
                    value={amount}
                  />
                </label>
                {depositError && (
                  <p className="wallet-deposit__error" role="alert">
                    {depositError}
                  </p>
                )}
                <button
                  className="library-primary-link"
                  disabled={isSubmitting}
                  type="submit"
                >
                  {isSubmitting ? "Đang chuyển đến cổng thanh toán..." : "Nạp tiền"}
                </button>
              </form>
            </section>

            <section
              aria-labelledby="wallet-transactions-title"
              className="wallet-transactions"
            >
              <div className="wallet-transactions__heading">
                <div>
                  <p className="library-eyebrow">Lịch sử ví</p>
                  <h2 id="wallet-transactions-title">Giao dịch của tôi</h2>
                </div>
                <button
                  className="wallet-transactions__refresh"
                  disabled={isLoading}
                  onClick={loadWallet}
                  type="button"
                >
                  Làm mới
                </button>
              </div>

              {transactionError && (
                <div className="library-error" role="alert">
                  <p>{transactionError}</p>
                  <button
                    onClick={async () => {
                      setTransactionError("");
                      try {
                        setTransactions(await fetchMyTransactions());
                      } catch (error) {
                        setTransactionError(
                          getApiErrorMessage(
                            error,
                            "Không thể tải lịch sử giao dịch.",
                          ),
                        );
                      }
                    }}
                    type="button"
                  >
                    Thử tải lại lịch sử
                  </button>
                </div>
              )}

              <div className="wallet-transaction-filters">
                <label>
                  <span className="visually-hidden">Tìm giao dịch</span>
                  <input
                    onChange={updateSearch}
                    placeholder="Tìm mã giao dịch hoặc nội dung"
                    type="search"
                    value={search}
                  />
                </label>
                <label>
                  <span className="visually-hidden">Lọc theo trạng thái</span>
                  <select
                    onChange={(event) => {
                      setStatus(event.target.value);
                      setPage(1);
                    }}
                    value={status}
                  >
                    {TRANSACTION_STATUSES.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="visually-hidden">Sắp xếp theo ngày</span>
                  <select
                    onChange={(event) => setSortOrder(event.target.value)}
                    value={sortOrder}
                  >
                    <option value="newest">Mới nhất trước</option>
                    <option value="oldest">Cũ nhất trước</option>
                  </select>
                </label>
              </div>

              {visibleTransactions.length === 0 ? (
                <div className="library-empty wallet-transactions__empty">
                  <h3>
                    {transactions.length === 0
                      ? "Chưa có giao dịch"
                      : "Không tìm thấy giao dịch"}
                  </h3>
                  <p>
                    {transactions.length === 0
                      ? "Giao dịch nạp tiền và thanh toán sẽ xuất hiện tại đây."
                      : "Thử đổi từ khóa tìm kiếm hoặc trạng thái."}
                  </p>
                </div>
              ) : (
                <div className="wallet-transaction-table-wrap">
                  <table className="wallet-transaction-table">
                    <thead>
                      <tr>
                        <th>Mã giao dịch</th>
                        <th>Nội dung</th>
                        <th>Thời gian</th>
                        <th>Số tiền</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleTransactions.map((transaction, index) => (
                        <tr key={getTransactionId(transaction, index)}>
                          <td>{transaction.code || "—"}</td>
                          <td>{transaction.type || "Giao dịch ví"}</td>
                          <td>{formatTransactionDate(transaction.createdAt)}</td>
                          <td>{formatTransactionAmount(transaction.amount)}</td>
                          <td>
                            <span
                              className={`wallet-transaction-status wallet-transaction-status--${String(
                                transaction.status ?? "unknown",
                              )
                                .toLowerCase()
                                .replace(/[^a-z]+/g, "-")}`}
                            >
                              {getTransactionStatusLabel(transaction.status)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {totalPages > 1 && (
                <nav
                  aria-label="Phân trang giao dịch"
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
          </>
        )}
      </section>
    </main>
  );
}

export default WalletPage;
