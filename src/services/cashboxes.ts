import apiClient from "@/lib/axios";

export type CashboxId = "cash" | "sham_cash";

export const cashboxes = [
  { id: "cash", name: "صندوق نقدي", currencies: ["SYP", "USD"] },
  { id: "sham_cash", name: "شام كاش", currencies: ["SYP", "USD"] },
] as const;

export type CashboxBalance = { id: CashboxId; name: string; balances: Record<"SYP" | "USD", number> };

export async function getCashboxBalances(): Promise<CashboxBalance[]> {
  const response = await apiClient.get("/api/cashboxes/balances");
  return response.data.boxes;
}

export async function transferCashboxBalance(data: {
  fromCashboxId: CashboxId; toCashboxId: CashboxId; fromCurrency: string; toCurrency: string;
  fromAmount: number; toAmount: number; note?: string;
}) {
  const response = await apiClient.post("/api/cashboxes/transfers", data);
  return response.data;
}
