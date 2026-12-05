import { expect, it } from "vitest";
import { supplierStatementOperations } from "./supplierStatement";

it("sorts purchases, payments and refunds newest first and separates their amounts", () => {
  const operations = supplierStatementOperations({
    purchases: [{ name: "منتج", totalPrice: 100, date: "2026-12-01" }],
    payments: [
      { note: "دفعة", amount: "-60", date: "2026-12-02" },
      { note: "استرداد", amount: 10, date: "2026-12-03" },
    ],
  });
  expect(operations.map(({ details }) => details)).toEqual(["استرداد", "دفعة", "منتج"]);
  expect(operations[0].receivedFromSupplier).toBe(10);
  expect(operations[1].fromCustomer).toBe(60);
  expect(operations[2].toTheCustoemr).toBe(100);
});

it("supports a supplier with no transactions", () => {
  expect(supplierStatementOperations({})).toEqual([]);
});
