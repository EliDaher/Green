import { decimal, roundNumber } from "@/lib/numbers";
import React, { useState } from 'react'
import PopupForm from '../ui/custom/PopupForm';
import { Button } from '../ui/button';
import FormInput from '../ui/custom/FormInput';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createPayment, Payment } from '@/services/payments';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { toast } from 'sonner';
import CashboxSelector from './CashboxSelector';
import { CashboxId } from '@/services/cashboxes';

export default function TakeBalanceForm({isOpen, setIsOpen, className}: {isOpen: boolean; setIsOpen: React.Dispatch<React.SetStateAction<boolean>>; className?: string})  {
    const queryClient = useQueryClient();

    const [amount, setAmount] = useState<number>(0);
    const [note, setNote] = useState<string>("");
    const [operationOwner, setOperationOwner] = useState("");
    const [currency, setCurrency] = useState<string>("USD");
    const [exchangeRate, setExchangeRate] = useState<number>(1);
    const [cashboxId, setCashboxId] = useState<CashboxId>('cash');


    const createPaymentMutate = useMutation({
      mutationFn: (dataToSend: Payment) =>
        createPayment({ newPayment: dataToSend }),
      onSuccess: () => {
        toast.success("تم اضافة الدفعة!");
        setIsOpen(false);
        setAmount(0);
        setNote("");
        setOperationOwner("");
        void queryClient.invalidateQueries({ queryKey: ["payments-table"] });
        void queryClient.invalidateQueries({ queryKey: ["cashbox-balances"] });
      },
      onError: (error) => {
        console.error(error);
        toast.error("حدث خطأ اثناء الاضافة");
      },
    });


    return (
        <div>
          <PopupForm
            title="دفع من الصندوق"
            trigger={
              <Button
                className={`${className}`}
                onClick={(e) => {
                  setIsOpen(true);
                  e.stopPropagation();
                }}
                variant="destructive"
              >
                دفع
              </Button>
            }
            isOpen={isOpen}
            setIsOpen={setIsOpen}
          >
            <form
              className="space-y-4 mt-4"
              onSubmit={(e) => {
                e.preventDefault();

                if (amount <= 0) {
                  toast.error("الرجاء ادخال قيمة صحيحة للدفعة");
                  return;
                }

                if (currency !== "USD" && exchangeRate <= 0) {
                  toast.error("الرجاء ادخال سعر صرف صحيح");
                  return;
                }

                if (note.trim() === "") {
                  toast.error("الرجاء ادخال ملاحظة للدفعة");
                  return;
                }

                createPaymentMutate.mutate({
                  supplierId: "elidaher",
                  amount:
                    currency == "USD"
                      ? -amount
                      : -roundNumber(decimal(roundNumber(amount)).div(roundNumber(exchangeRate))),
                  note,
                  operationOwner: operationOwner.trim(),
                  currency: currency,
                  exchangeRate: exchangeRate,
                  amount_base: -amount,
                cashboxId,
                  type: "expense",
                  source: "cashbox",
                  balanceApplied: false,
                });
              }}
            >
              <FormInput
                label="قيمة الدفعة"
                id="payment-amount"
                type="text"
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
              <FormInput
                label="اسم صاحب العملية (اختياري)"
                id="expense-operation-owner"
                type="text"
                value={operationOwner}
                onChange={(e) => setOperationOwner(e.target.value)}
              />
              {
                <>
                  <CashboxSelector cashboxId={cashboxId} onCashboxChange={setCashboxId} currency={currency} onCurrencyChange={setCurrency} />
                  <FormInput
                    id="exchangeRate"
                    label="سعر الصرف"
                    onChange={(e) => setExchangeRate(Number(e.target.value))}
                    disabled={currency === "USD"}
                  />
                </>
              }

              <Button className="w-full" type="submit">
                اتمام العملية
              </Button>
            </form>
          </PopupForm>
        </div>
    );
}
