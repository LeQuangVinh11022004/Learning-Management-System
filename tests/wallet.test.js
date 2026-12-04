import test from "node:test";
import assert from "node:assert/strict";
import {
  filterTransactions,
  formatTransactionAmount,
  formatTransactionDate,
  formatWalletCurrency,
  getSafePaymentUrl,
  getTransactionStatusLabel,
  validateWalletDepositAmount,
  validateWalletWithdrawalAmount,
  WALLET_DEPOSIT_MAX,
  WALLET_DEPOSIT_MIN,
} from "../src/utils/wallet.js";

test("validates wallet deposit amount limits and integer input", () => {
  assert.equal(validateWalletDepositAmount(WALLET_DEPOSIT_MIN), "");
  assert.equal(validateWalletDepositAmount(WALLET_DEPOSIT_MAX), "");
  assert.match(validateWalletDepositAmount(9999), /10.000/);
  assert.match(validateWalletDepositAmount(10000001), /10.000/);
  assert.match(validateWalletDepositAmount(10000.5), /số nguyên/);
  assert.match(validateWalletDepositAmount(""), /số nguyên/);
});

test("validates instructor withdrawals against the available balance", () => {
  assert.equal(validateWalletWithdrawalAmount(1, 100000), "");
  assert.equal(validateWalletWithdrawalAmount(100000, 100000), "");
  assert.match(validateWalletWithdrawalAmount(100001, 100000), /không đủ/i);
  assert.match(validateWalletWithdrawalAmount(0, 100000), /số nguyên dương/i);
  assert.match(validateWalletWithdrawalAmount(1000.5, 100000), /số nguyên dương/i);
  assert.match(validateWalletWithdrawalAmount(1000, "invalid"), /xác định số dư/i);
});

test("only accepts HTTPS payment gateway redirects", () => {
  assert.equal(
    getSafePaymentUrl("https://payment.example/checkout"),
    "https://payment.example/checkout",
  );
  assert.equal(getSafePaymentUrl("http://payment.example/checkout"), "");
  assert.equal(getSafePaymentUrl("javascript:alert(1)"), "");
  assert.equal(getSafePaymentUrl("not a URL"), "");
});

test("filters and sorts transactions without mutating the input list", () => {
  const oldest = {
    code: "TX-1",
    type: "Wallet deposit",
    status: "Completed",
    createdAt: "2026-01-01T10:00:00Z",
  };
  const newest = {
    code: "TX-2",
    type: "Course purchase",
    status: "On Hold",
    createdAt: "2026-02-01T10:00:00Z",
  };
  const transactions = [oldest, newest];

  assert.deepEqual(filterTransactions(transactions), [newest, oldest]);
  assert.deepEqual(
    filterTransactions(transactions, {
      search: "deposit",
      status: "Completed",
      sortOrder: "oldest",
    }),
    [oldest],
  );
  assert.deepEqual(transactions, [oldest, newest]);
});

test("formats currency, transaction cents, dates, and known statuses", () => {
  assert.match(formatWalletCurrency(120000), /120\.000/);
  assert.match(formatTransactionAmount(12345), /123,45/);
  assert.match(formatTransactionAmount(12345), /₫/);
  assert.equal(formatTransactionAmount("invalid"), "Không xác định");
  assert.equal(formatTransactionDate("invalid"), "Ngày không hợp lệ");
  assert.equal(getTransactionStatusLabel("Completed"), "Thành công");
  assert.equal(getTransactionStatusLabel("On Hold"), "Đang xử lý");
  assert.equal(getTransactionStatusLabel("Cancelled"), "Đã hủy");
  assert.equal(getTransactionStatusLabel("Unknown"), "Unknown");
});
