import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import PopupForm from "../ui/custom/PopupForm";
import { Button } from "../ui/button";
import FormInput from "../ui/custom/FormInput";
import CashboxSelector from "./CashboxSelector";
import { CashboxId, transferCashboxBalance } from "@/services/cashboxes";
import { toast } from "sonner";

export default function CashboxTransferForm() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [fromCashboxId, setFromCashboxId] = useState<CashboxId>("cash");
  const [toCashboxId, setToCashboxId] = useState<CashboxId>("sham_cash");
  const [fromCurrency, setFromCurrency] = useState("USD");
  const [toCurrency, setToCurrency] = useState("SYP");
  const [fromAmount, setFromAmount] = useState(0);
  const [toAmount, setToAmount] = useState(0);
  const [note, setNote] = useState("");
  const mutation = useMutation({
    mutationFn: transferCashboxBalance,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["payments-table"] });
      void queryClient.invalidateQueries({ queryKey: ["cashbox-balances"] });
      setOpen(false);
      toast.success("تم التحويل بين الصناديق");
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "تعذر تنفيذ التحويل"),
  });

  return (
    <PopupForm title="تحويل بين الصناديق" trigger={<Button type="button" variant="outline">تحويل</Button>} isOpen={open} setIsOpen={setOpen}>
      <form className="space-y-4" dir="rtl" onSubmit={(event) => {
        event.preventDefault();
        if (fromCashboxId === toCashboxId || fromAmount <= 0 || toAmount <= 0) {
          toast.error("اختر صندوقين مختلفين وأدخل مبالغ صحيحة");
          return;
        }
        mutation.mutate({ fromCashboxId, toCashboxId, fromCurrency, toCurrency, fromAmount, toAmount, note });
      }}>
        <div className="rounded-lg border p-3"><p className="mb-3 text-sm font-medium">من الصندوق</p><CashboxSelector cashboxId={fromCashboxId} onCashboxChange={setFromCashboxId} currency={fromCurrency} onCurrencyChange={setFromCurrency} /><FormInput className="mt-3" label="المبلغ المرسل" type="number" value={fromAmount} onChange={(e) => setFromAmount(Number(e.target.value))} /></div>
        <div className="rounded-lg border p-3"><p className="mb-3 text-sm font-medium">إلى الصندوق</p><CashboxSelector cashboxId={toCashboxId} onCashboxChange={setToCashboxId} currency={toCurrency} onCurrencyChange={setToCurrency} /><FormInput className="mt-3" label="المبلغ المستلم" type="number" value={toAmount} onChange={(e) => setToAmount(Number(e.target.value))} /></div>
        <FormInput label="ملاحظة (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} />
        <Button className="w-full" type="submit" disabled={mutation.isPending}>{mutation.isPending ? "جارٍ التحويل..." : "إتمام التحويل"}</Button>
      </form>
    </PopupForm>
  );
}
