import { CashboxId, cashboxes } from "@/services/cashboxes";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function CashboxSelector({ cashboxId, onCashboxChange, currency, onCurrencyChange }: {
  cashboxId: CashboxId; onCashboxChange: (id: CashboxId) => void; currency: string; onCurrencyChange: (currency: string) => void;
}) {
  const selected = cashboxes.find((box) => box.id === cashboxId) ?? cashboxes[0];
  const changeBox = (id: CashboxId) => {
    const box = cashboxes.find((item) => item.id === id)!;
    onCashboxChange(id);
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="text-right">
        <label className="mb-1 block text-sm font-medium">الصندوق</label>
        <Select value={cashboxId} onValueChange={changeBox}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{cashboxes.map((box) => <SelectItem key={box.id} value={box.id}>{box.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="text-right">
        <label className="mb-1 block text-sm font-medium">العملة</label>
        <Select value={currency} onValueChange={onCurrencyChange}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{selected.currencies.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </div>
  );
}
