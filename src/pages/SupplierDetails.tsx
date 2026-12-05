import { supplierQueryKey } from "@/services/supplier";
import { decimal, formatNumber, roundNumber } from "@/lib/numbers";
import DetailsInputs from "@/components/Customers/DetailsInputs";
import { DataTable } from "@/components/dashboard/DataTable";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import PaymentTypeSelector from "@/components/sellProduct/PaymentTypeSelector";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import ConfirmForm from "@/components/ui/custom/ConfirmForm";
import FormInput from "@/components/ui/custom/FormInput";
import PopupForm from "@/components/ui/custom/PopupForm";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getSupplierById } from "@/services/supplier";
import { deletePayment } from "@/services/payments";
import {
  handleSupplierReturn,
  paySupplierDebt,
} from "@/services/transaction";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Skeleton from "@mui/material/Skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PDFDownloadLink } from "@react-pdf/renderer";
import CustomerPDF from "@/components/pdf/CustomerPDF";
import PdfDocument from "@/components/pdf/PdfDocument";
import { supplierStatementOperations } from "@/components/pdf/supplierStatement";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import CashboxSelector from "@/components/FinancialStatement/CashboxSelector";
import { CashboxId } from "@/services/cashboxes";

export default function SupplierDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const supplierId = location.state; // يفترض أن يكون ID فقط

  const [isOpen, setIsOpen] = useState(false);
  const [isOpenTo, setIsOpenTo] = useState(false);
  const [returnAmount, setReturnAmount] = useState('');
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [isDebt, setIsDebt] = useState<"cash" | "part" | "debt">("cash");
  const [partValue, setPartValue] = useState(0);
  const [reason, setReason] = useState("");
  const [currency, setCurrency] = useState("");
  const [exchangeRate, setExchangeRate] = useState(1);
  const [cashboxId, setCashboxId] = useState<CashboxId>("cash");
  const [openRowId, setOpenRowId] = useState<string>(null);

  const queryClient = useQueryClient();
  const [supplier, setSupplier] = useState<any>({});

  // ✅ جلب بيانات المورد
  const { data, isLoading } = useQuery({
    queryKey: ["supplier-details", supplierId],
    queryFn: () => getSupplierById(supplierId),
    enabled: !!supplierId,
  });

  const savedSupplier = data?.data;
  const statement = useMemo(() => savedSupplier && (
    <PdfDocument>
      <CustomerPDF
        supplierStatement
        customerName={savedSupplier.name}
        balance={savedSupplier.balance ?? 0}
        operations={supplierStatementOperations(savedSupplier)}
      />
    </PdfDocument>
  ), [savedSupplier]);

  // ✅ تحديث الحالة عند وصول البيانات
  useEffect(() => {
    if (data?.data) {
      setSupplier(data.data);
    }
  }, [data]);

  // 🔹 دفعات المورد
  const paySupplierDebtMutation = useMutation({
    mutationFn: (dataToSend: any) => paySupplierDebt(dataToSend as any),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supplierQueryKey });
      toast.success("تم إضافة الدفعة بنجاح!");
      setAmount("");
      setNote("");
      setIsOpen(false);
      setIsOpenTo(false);
      queryClient.invalidateQueries({
        queryKey: ["supplier-details"],
      });
    },
    onError: (error) => {
      console.error(error);
      toast.error("حدث خطأ أثناء إضافة الدفعة");
    },
  });

  const deletePaymentMutation = useMutation({
    mutationFn: deletePayment,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supplierQueryKey });
      toast.success("تم حذف الدفعة بنجاح");
      queryClient.invalidateQueries({ queryKey: ["supplier-details", supplierId] });
      queryClient.invalidateQueries({ queryKey: ["payments-table"] });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || "حدث خطأ أثناء حذف الدفعة");
    },
  });

  // 🔹 إرجاع منتجات المورد
  const returnMutation = useMutation({
    mutationFn: (dataToSend: {
      productCode: string;
      supplierId: string;
      warehouse: string;
      qty: number;
      returnValue: number;
      referenceId: string;
      productId: string;
      returnType: "debt" | "cash" | "part";
      partValue: number;
      reason: string;
    }) => handleSupplierReturn(dataToSend),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supplierQueryKey });
      toast.success("تم الارجاع بنجاح!");
      setReturnAmount('');
      setOpenRowId(null);
      queryClient.invalidateQueries({
        queryKey: ["supplier-details"],
      });
    },
    onError: (error) => {
      console.error(error);
      toast.error("حدث خطأ أثناء ارجاع المنتج");
    },
  });

  const paymentsColumns = [
    { label: "المعرف", key: "id", hidden: true },
    { label: "المبلغ", key: "amount", sortable: true },
    { label: "الوصف", key: "note", sortable: true },
    { label: "التاريخ", key: "date", sortable: true },
  ];

  const purchasesColumns = [
    { label: "المعرف", key: "id", hidden: true },
    { label: "كود المادة", key: "code", sortable: true },
    { label: "اسم المادة", key: "name", sortable: true },
    { label: "الكمية", key: "quantity", sortable: true },
    { label: "المستودع", key: "warehouse", sortable: true },
    { label: "كلفة النقل", key: "transferCost", sortable: true },
    { label: "السعر النهائي", key: "totalPrice", sortable: true },
    { label: "التاريخ", key: "date", sortable: true },
  ];

  const handleReturn = async (e: React.FormEvent, row) => {
    e.preventDefault();
    try {
      const productId = row.productId || row.productID;
      const quantityToReturn = Number(returnAmount);

      if (!productId) {
        toast.error("تعذر تحديد المنتج المرتبط بعملية الشراء");
        return;
      }

      if (!quantityToReturn || quantityToReturn <= 0) {
        toast.error("الرجاء إدخال كمية صحيحة للإرجاع");
        return;
      }

      const payload = {
        productCode: row.code,
        supplierId: supplierId.id,
        warehouse: row.warehouse,
        qty: quantityToReturn,
        returnType: isDebt,
        returnValue: quantityToReturn * row.payPrice,
        referenceId: row.id,
        productId,
        partValue: partValue,
        reason: reason,
      };
      returnMutation.mutate(payload);
    } catch (error: any) {
      console.error(
        "❌ خطأ أثناء الإرجاع:",
        error.response?.data || error.message,
      );
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6" dir="rtl">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">بيانات المورد</h1>
          <Button onClick={() => navigate(-1)} variant="outline">
            <ArrowLeft className="ml-2 w-4 h-4" /> رجوع
          </Button>
        </div>

        {/* معلومات أساسية */}
        <Card>
          <CardHeader>
            <CardTitle>المعلومات الأساسية</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4">
            <DetailsInputs
              customer={supplier}
              setCustomer={setSupplier}
              isSupplier={true}
            />

            <div className="grid grid-cols-2 gap-4">
              {statement && (
                <Button asChild variant="outline" className="col-span-2">
                  <PDFDownloadLink
                    document={statement}
                    fileName={`كشف_حساب_المورد_${savedSupplier.name}.pdf`}
                  >
                    {({ loading, error }) => error
                      ? "تعذّر إنشاء كشف الحساب"
                      : loading ? "جاري إنشاء كشف الحساب…" : "حفظ كشف الحساب PDF"}
                  </PDFDownloadLink>
                </Button>
              )}
              {/* دفعة من المورد */}
              <PopupForm
                title="دفعة من المورد"
                trigger={
                  <Button
                    className="w-full"
                    onClick={(e) => {
                      setIsOpen(true);
                      e.stopPropagation();
                    }}
                    variant="accent"
                    size="sm"
                  >
                    دفعة من المورد
                  </Button>
                }
                isOpen={isOpen}
                setIsOpen={setIsOpen}
              >
                <form
                  className="space-y-4 mt-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    paySupplierDebtMutation.mutate({
                      supplierId: supplierId.id,
                      amount:
                        currency == "USD"
                          ? amount
                          : roundNumber(decimal(roundNumber(amount)).div(roundNumber(exchangeRate))),
                      note,
                      currency: currency,
                      exchangeRate: exchangeRate,
                      amount_base: amount,
                      cashboxId,
                    });
                  }}
                >
                  <FormInput
                    label="قيمة الدفعة"
                    id="payment-amount"
                    type="text"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                  <FormInput
                    label="ملاحظات"
                    id="note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <CashboxSelector cashboxId={cashboxId} onCashboxChange={setCashboxId} currency={currency || "USD"} onCurrencyChange={setCurrency} />
                  <FormInput
                    id="exchangeRate"
                    label="سعر الصرف"
                    value={currency == "USD" ? 1 : exchangeRate}
                    onChange={(e) => setExchangeRate(Number(e.target.value))}
                    disabled={currency === "USD"}
                  />
                  <Button className="w-full" type="submit">
                    دفع للمورد
                  </Button>
                </form>
              </PopupForm>

              {/* دفع للمورد */}
              <PopupForm
                title="دفع للمورد"
                trigger={
                  <Button className="w-full" variant="destructive" size="sm">
                    دفع للمورد
                  </Button>
                }
                isOpen={isOpenTo}
                setIsOpen={setIsOpenTo}
              >
                <form
                  className="space-y-4 mt-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    paySupplierDebtMutation.mutate({
                      supplierId: supplierId,
                      amount:
                        currency == "USD"
                          ? -amount
                          : -roundNumber(decimal(roundNumber(amount)).div(roundNumber(exchangeRate))),
                      note,
                      currency: currency,
                      exchangeRate: exchangeRate,
                      amount_base: -amount,
                      cashboxId,
                    });
                  }}
                >
                  <FormInput
                    label="قيمة الدفعة"
                    id="payment-amount"
                    type="text"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                  <FormInput
                    label="ملاحظات"
                    id="note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <CashboxSelector cashboxId={cashboxId} onCashboxChange={setCashboxId} currency={currency || "USD"} onCurrencyChange={setCurrency} />
                  <FormInput
                    id="exchangeRate"
                    label="سعر الصرف"
                    value={currency == "USD" ? 1 : exchangeRate}
                    onChange={(e) => setExchangeRate(Number(e.target.value))}
                    disabled={currency === "USD"}
                  />
                  <Button className="w-full" type="submit">
                    دفع للمورد
                  </Button>
                </form>
              </PopupForm>
            </div>
          </CardContent>
        </Card>

        {/* معاملات المورد */}
        <Card className="overflow-x-auto">
          {isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : !data?.data?.payments?.length &&
            !data?.data?.purchases?.length ? (
            <p className="text-muted-foreground text-center">
              لا توجد معاملات حالياً.
            </p>
          ) : (
            <CardContent className="space-y-4 md:space-y-0 grid grid-cols-1 md:grid-cols-2 gap-4">
              <DataTable
                title="الدفعات"
                columns={paymentsColumns}
                data={[...(data?.data?.payments || [])].sort(
                  (a, b) =>
                    new Date(b.date).getTime() - new Date(a.date).getTime(),
                )}
                renderRowActions={(row) => (
                  <ConfirmForm
                    title="حذف الدفعة"
                    description="هل أنت متأكد؟ سيتم حذف الدفعة وعكس تأثيرها على رصيد المورد."
                    confirmText="نعم، احذف الدفعة"
                    loading={deletePaymentMutation.isPending}
                    onConfirm={() => deletePaymentMutation.mutate(row.id)}
                    trigger={
                      <Button
                        variant="destructive"
                        size="icon"
                        disabled={deletePaymentMutation.isPending || !row.id}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    }
                  />
                )}
              />
              <DataTable
                title="عمليات الشراء"
                columns={purchasesColumns}
                data={(data?.data?.purchases || []).map((purchase: any) => ({
                  ...purchase,
                  transferCost: Number(purchase.transferCost || 0),
                }))}
                renderRowActions={(row) => (
                  <PopupForm
                    title={`إرجاع منتج: ${row.code} - ${row.name || ""}`}
                    isOpen={openRowId === row.id.toString()}
                    setIsOpen={() => setOpenRowId(null)}
                    trigger={
                      <Button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setOpenRowId(row.id.toString());
                          console.log("row id:", openRowId);
                        }}
                      >
                        إرجاع
                      </Button>
                    }
                  >
                    <form
                      onSubmit={(e) => handleReturn(e, row)}
                      className="space-y-4"
                    >
                      <div>
                        <FormInput
                          label="الكمية"
                          id="return-quantity"
                          type="number"
                          value={returnAmount}
                          onChange={(e) => setReturnAmount(e.target.value)}
                        />
                        <p className="text-sm text-gray-500">
                          الكمية الأصلية: {formatNumber(row.quantity)}
                          <br />
                          سعر الواحدة: {formatNumber(row.payPrice)}
                        </p>
                      </div>

                      <p className="font-semibold">
                        المبلغ الإجمالي: {formatNumber(decimal(row.payPrice).times(returnAmount || 0).toNumber())}
                      </p>

                      <PaymentTypeSelector
                        value={isDebt}
                        onChange={setIsDebt}
                        partValue={partValue}
                        onPartValueChange={(v) => setPartValue(v)}
                      />

                      <FormInput
                        id={`return-reason`}
                        label="ملاحظات"
                        type="text"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />

                      <div className="flex justify-end mt-2">
                        <Button
                          type="submit"
                          className="w-full"
                          disabled={returnMutation.isPending}
                        >
                          {returnMutation.isPending
                            ? "جاري التأكيد..."
                            : "تأكيد الإرجاع"}
                        </Button>
                      </div>
                    </form>
                  </PopupForm>
                )}
              />
            </CardContent>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}

