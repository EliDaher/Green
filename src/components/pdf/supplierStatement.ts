import type { Operations } from "./CustomerPDF";
import { parseDate } from "@/utils/parseDate";

interface SupplierTransactions {
  purchases?: { name?: string; totalPrice?: number | string; date?: string }[];
  payments?: { note?: string; amount?: number | string; date?: string }[];
}

function amountOf(value: number | string | undefined) {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

export function supplierStatementOperations({
  purchases = [],
  payments = [],
}: SupplierTransactions): Operations[] {
  return [
    ...purchases.map((purchase) => ({
      details: purchase.name || "شراء من المورد",
      date: purchase.date || "",
      toTheCustoemr: amountOf(purchase.totalPrice),
      fromCustomer: 0,
    })),
    ...payments.map((payment) => {
      const amount = amountOf(payment.amount);
      return {
        details: payment.note || (amount > 0 ? "دفعة من المورد" : "دفعة للمورد"),
        date: payment.date || "",
        toTheCustoemr: 0,
        fromCustomer: Math.max(0, -amount),
        receivedFromSupplier: Math.max(0, amount),
      };
    }),
  ].sort((a, b) => parseDate(b.date) - parseDate(a.date));
}
