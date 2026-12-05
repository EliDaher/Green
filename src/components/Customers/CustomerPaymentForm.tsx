import { customerSummaryKey } from "@/services/customer";
import { decimal, roundNumber } from "@/lib/numbers";
import React, { useState } from "react";
import PopupForm from "../ui/custom/PopupForm";
import { Button } from "../ui/button";
import FormInput from "../ui/custom/FormInput";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { payCustomerDebt } from "@/services/transaction";
import { toast } from "sonner";
import CashboxSelector from "@/components/FinancialStatement/CashboxSelector";
import { CashboxId } from "@/services/cashboxes";

export default function CustomerPaymentForm({ isOpen, setIsOpen, customerId }: {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  customerId: string;
}) {
  const [isDebt, setIsDebt] = useState<"cash" | "part" | "debt">("cash");
  const [partValue, setPartValue] = useState(0);
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const [currency, setCurrency] = useState("");
  const [exchangeRate, setExchangeRate] = useState(1);
  const [cashboxId, setCashboxId] = useState<CashboxId>("cash");

  const queryClient = useQueryClient();

  const payCustomerDebtMutation = useMutation({
    mutationFn: (dataToSend: any) => payCustomerDebt(dataToSend as any),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: customerSummaryKey });
      toast.success("تم إضافة الدفعة بنجاح!");
      setAmount(0);
      setNote("");
      setCurrency("");
      setExchangeRate(1);
      setIsOpen(false);
      queryClient.invalidateQueries({ queryKey: ["customer-details"] });
    },
    onError: (error) => {
      console.error(error);
      toast.error("حدث خطأ أثناء إضافة الدفعة");
    },
  });

  return (
    <PopupForm
      title="اضافة دفعة"
      trigger={
        <Button
          onClick={(e) => {
            setIsOpen(true);
            e.stopPropagation();
          }}
          variant="accent"
          size="sm"
          className="w-full"
        >
          اضافة دفعة من الزبون
        </Button>
      }
      isOpen={isOpen}
      setIsOpen={setIsOpen}
    >
      <form
        className="space-y-4 mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          payCustomerDebtMutation.mutate({
            customerId,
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
          type="number"
          value={amount.toString()}
          onChange={(e) => setAmount(Number(e.target.value))}
        />
        <FormInput
          label="ملاحظات"
          id="note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        {!(isDebt == "debt") && (
          <>
            {" "}
            <CashboxSelector cashboxId={cashboxId} onCashboxChange={setCashboxId} currency={currency || "USD"} onCurrencyChange={setCurrency} />
            <FormInput
              id="exchangeRate"
              label="سعر الصرف"
              value={currency == "USD" ? 1 : exchangeRate}
              onChange={(e) => setExchangeRate(Number(e.target.value))}
              disabled={currency === "USD"}
            />
          </>
        )}

        <Button className="w-full" type="submit">
          اضافة دفعة
        </Button>
      </form>
    </PopupForm>
  );
}
