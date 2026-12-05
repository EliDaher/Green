import { DataTable } from "@/components/dashboard/DataTable";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import Loading from "@/components/ui/custom/Loading";
import getAllPayments, { Payment } from "@/services/payments";
import { useQuery } from "@tanstack/react-query";

export default function SideExpenses() {
  const { data: payments = [], isLoading } = useQuery<Payment[]>({
    queryKey: ["payments-table"],
    queryFn: getAllPayments,
  });

  const cashboxPayments = payments
    .filter((payment) => payment.source === "cashbox" &&
      (payment.type === "income" || payment.type === "expense") &&
      payment.supplierId === "elidaher")
    .slice()
    .reverse()
    .map((payment) => ({
      ...payment,
      typeLabel: payment.type === "income" ? "قبض" : "دفع",
      displayedAmount: Math.abs(payment.amount_base),
      cashboxLabel: payment.cashboxId === "sham_cash" ? "شام كاش" : "صندوق نقدي",
      operationOwner: payment.operationOwner || "—",
    }));

  return (
    <DashboardLayout>
      <div dir="rtl" className="space-y-6">
        <h1 className="text-2xl font-bold">مصاريف جانبية</h1>
        {isLoading ? <Loading /> : (
          <DataTable
            title="حركات الصندوق الجانبية"
            columns={[
              { label: "النوع", key: "typeLabel", sortable: true },
              { label: "المبلغ", key: "displayedAmount", sortable: true },
              { label: "العملة", key: "currency", sortable: true },
              { label: "الصندوق", key: "cashboxLabel", sortable: true },
              { label: "اسم صاحب العملية", key: "operationOwner", sortable: true },
              { label: "الملاحظة", key: "note", sortable: true },
              { label: "التاريخ", key: "date", sortable: true },
            ]}
            data={cashboxPayments}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
