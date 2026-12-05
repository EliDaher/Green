import { supplierQueryKey } from "@/services/supplier";
import { normalizeNumbers, decimal, roundNumber } from "@/lib/numbers";
import React, { useEffect } from "react";
import PopupForm from "../ui/custom/PopupForm";
import { Button } from "../ui/button";
import FormInput from "../ui/custom/FormInput";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { payNewProduct } from "@/services/transaction";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addProductSchema } from "@/schemas/addProduct.schema";
import { z } from "zod";
import SupplierSelect from "./SupplierSelect";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import WarehouseSelect from "../Warehouses/WarehouseSelect";
import { toast } from "sonner";
import { queryKeys } from "@/lib/queryKeys";
import { useProductsGrouping } from "@/hooks/useProductsGrouping";
import { useCategories } from "@/hooks/useCategories";
import CreateCategoryForm from "@/components/Categories/CreateCategoryForm";
import AddWarehouse from "@/components/Warehouses/AddWarehouse";
import CashboxSelector from "@/components/FinancialStatement/CashboxSelector";
import { CashboxId } from "@/services/cashboxes";

type FormValues = z.infer<typeof addProductSchema>;

export default function AddProductForm({
  isOpen,
  setIsOpen,
  row, // ✅ موجودة
}: {
  isOpen: boolean;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  row?: any;
}) {
  const { groupByCategory } = useProductsGrouping();
  const groupedProducts = groupByCategory();
  const { data: savedCategories = [] } = useCategories();
  const [openCategory, setOpenCategory] = React.useState(false);
  const [openWarehouse, setOpenWarehouse] = React.useState(false);
  const [cashboxId, setCashboxId] = React.useState<CashboxId>("cash");
  const categoriesName = Array.from(
    new Map(
      [...savedCategories.map((category) => category.name), ...Object.keys(groupedProducts)]
        .map((name) => name.trim())
        .filter(Boolean)
        .map((name) => [name.toLocaleLowerCase(), name]),
    ).values(),
  ).map(c => {
    return {
      id: c,
      name: c
    }
  });

  const queryClient = useQueryClient();
  const [openSupplier, setOpenSupplier] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(addProductSchema),
    defaultValues: {
      isDebt: "cash",
      currency: "USD",
      exchangeRate: 1,
      transferCost: 0,
      date: "",
    },
  });

  const isDebt = watch("isDebt");
  const currency = watch("currency");

  // ✅ تعبئة الفورم من row
  useEffect(() => {
    if (!row) return;

    reset({
      name: row.name,
      code: row.code,
      category: row.category,
      warehouse: row.warehouse,
      payPrice: row.payPrice,
      sellPrice: row.sellPrice,
      unit: row.unit,
      quantity: row.quantity ?? 1,
      supplierId: row.supplierId ?? "",
      transferCost: row.transferCost ?? 0,
      isDebt: "cash",
      currency: "USD",
      exchangeRate: 1,
      date: "",
    });
  }, [row, reset]);

  // ✅ Mutation
  const mutation = useMutation({
    mutationFn: (data: { newProduct: any; newPurchase: any }) =>
      payNewProduct(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supplierQueryKey });
      void queryClient.invalidateQueries({ queryKey: ["supplier-details"] });
      reset();
      setIsOpen(false);
      queryClient.invalidateQueries({
        queryKey: queryKeys.products,
      });
    },
  });

  // ✅ نفس منطقك التجاري السابق بالكامل
  const onSubmit = (values: FormValues) => {
    values = normalizeNumbers(values);
    const total = roundNumber(decimal(values.quantity).times(values.payPrice));
    const transferCost = Number(values.transferCost ?? 0);


    if (values.isDebt !== "debt" && !values.currency) {
      toast.error("الرجاء اختيار العملة");
      return;
    }

    if (values.isDebt === "part" && (values.partValue ?? 0) <= 0) {
      toast.error("الرجاء إدخال قيمة الدفعة الجزئية");
      return;
    }

    if (
      values.isDebt !== "debt" &&
      values.currency === "SYP" &&
      values.exchangeRate <= 0
    ) {
      toast.error("الرجاء إدخال سعر صرف صحيح");
      return;
    }

    if (values.isDebt === "part" && (values.partValue ?? 0) >= total) {
      toast.error("قيمة الدفعة الجزئية لا يمكن أن تكون أكبر أو تساوي المبلغ الكلي");
      return;
    }

    if (transferCost < 0) {
      toast.error("كلفة النقل يحبذ أن تكون صفر أو رقم إيجابي");
      return;
    }

    const remainingDebt =
      values.isDebt === "debt"
        ? total
        : values.isDebt === "cash"
          ? 0
          : total -
            (values.currency === "USD"
              ? values.partValue!
              : roundNumber(decimal(roundNumber(values.partValue!)).div(roundNumber(values.exchangeRate))));

    mutation.mutate({
      newProduct: {
        name: values.name,
        code: values.code,
        category: values.category,
        warehouse: values.warehouse,
        payPrice: values.payPrice,
        sellPrice: values.sellPrice,
        unit: values.unit,
        quantity: values.quantity,
      },
      newPurchase: {
        supplierId: values.supplierId,
        name: values.name,
        code: values.code,
        warehouse: values.warehouse,
        quantity: values.quantity,
        payPrice: values.payPrice,
        currency: values.currency!,
        exchangeRate: values.exchangeRate,
        amount_base: values.payPrice * values.exchangeRate,
        cashboxId,
        totalPrice: total,
        paymentStatus: "pending",
        remainingDebt,
        transferCost,
        ...(values.date ? { date: values.date } : {}),
      },
    });
    queryClient.invalidateQueries({ queryKey: ["products-table"] });
  };

  return (
    <PopupForm
      trigger={<></>}
      title={row ? "تعديل المنتج" : "شراء منتجات"}
      isOpen={isOpen}
      setIsOpen={setIsOpen}
      dialogClassName="max-w-4xl"
      contentClassName="space-y-0 p-0"
      footer={
        <div dir="rtl" className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
            إلغاء
          </Button>
          <Button form="product-purchase-form" type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "جارٍ الحفظ..." : row ? "حفظ التعديلات" : "إضافة المنتج"}
          </Button>
        </div>
      }
    >
      <CreateCategoryForm
        isOpen={openCategory}
        setIsOpen={setOpenCategory}
        onCreated={(category) => setValue("category", category.name, { shouldValidate: true })}
      />
      <AddWarehouse
        isOpen={openWarehouse}
        setIsOpen={setOpenWarehouse}
        onCreated={(warehouse) => setValue("warehouse", warehouse.name, { shouldValidate: true })}
      />
      <form
        id="product-purchase-form"
        dir="rtl"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 p-5 sm:p-6"
      >
        <section className="space-y-4">
          <div>
            <h3 className="font-semibold">بيانات المنتج</h3>
            <p className="text-sm text-muted-foreground">عرّف المنتج ومكان تخزينه.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput label="اسم المنتج" {...register("name")} error={errors.name?.message} />
            <FormInput label="رمز المنتج" {...register("code")} error={errors.code?.message} />
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <FormInput
                  label="الصنف"
                  {...field}
                  options={categoriesName}
                  error={errors.category?.message}
                  labelAction={
                    <button
                      type="button"
                      onClick={() => setOpenCategory(true)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      + صنف جديد
                    </button>
                  }
                />
              )}
            />
            <Controller
              control={control}
              name="warehouse"
              render={({ field }) => (
                <WarehouseSelect
                  label="المستودع"
                  value={field.value}
                  onChange={field.onChange}
                  onAddWarehouse={() => setOpenWarehouse(true)}
                />
              )}
            />
          </div>
        </section>

        <section className="space-y-4 border-t border-border/60 pt-5">
          <div>
            <h3 className="font-semibold">الكمية والتسعير</h3>
            <p className="text-sm text-muted-foreground">أدخل المخزون والأسعار لكل وحدة.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput label="الكمية" type="number" {...register("quantity")} />
            <FormInput label="الوحدة" {...register("unit")} />
            <FormInput label="سعر الشراء" type="number" {...register("payPrice")} />
            <FormInput label="سعر المبيع" type="number" {...register("sellPrice")} />
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-primary/15 bg-primary/5 p-4 sm:p-5">
          <div>
            <h3 className="font-semibold">الدفع والمورد</h3>
            <p className="text-sm text-muted-foreground">حدّد طريقة الدفع والمورد المسؤول عن العملية.</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["cash", "part", "debt"] as const).map((v) => (
              <Button
                key={v}
                type="button"
                variant={isDebt === v ? "default" : "outline"}
                className="h-11"
                onClick={() => setValue("isDebt", v)}
              >
                {v === "cash" ? "نقداً" : v === "part" ? "جزئي" : "دين"}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {isDebt === "part" && (
              <FormInput label="قيمة الدفعة" type="number" {...register("partValue")} />
            )}

            {isDebt !== "debt" && (
              <>
                <div className="sm:col-span-2">
                  <CashboxSelector
                    cashboxId={cashboxId}
                    onCashboxChange={setCashboxId}
                    currency={currency || "USD"}
                    onCurrencyChange={(value) => setValue("currency", value as "USD" | "SYP", { shouldValidate: true })}
                  />
                </div>
                <FormInput
                  label="سعر الصرف"
                  type="number"
                  disabled={currency === "USD"}
                  {...register("exchangeRate")}
                />
              </>
            )}
            <div className="sm:col-span-2">
              <Controller
                control={control}
                name="supplierId"
                render={({ field }) => (
                  <SupplierSelect
                    isOpen={openSupplier}
                    setIsOpen={setOpenSupplier}
                    supplierId={field.value}
                    setSupplierId={field.onChange}
                    withDataTable
                  />
                )}
              />
            </div>
          </div>
        </section>

        <details className="group rounded-xl border border-border/70">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium marker:hidden">
            <span className="flex items-center justify-between">
              خيارات إضافية
              <span className="text-muted-foreground transition-transform group-open:rotate-180">⌄</span>
            </span>
          </summary>
          <div className="grid grid-cols-1 gap-4 border-t border-border/70 p-4 sm:grid-cols-2">
            <FormInput
              label="تكلفة النقل (اختياري)"
              type="number"
              {...register("transferCost")}
              error={errors.transferCost?.message}
            />
            <FormInput
              label="تاريخ العملية (اختياري)"
              type="date"
              {...register("date")}
              error={errors.date?.message}
            />
          </div>
        </details>
      </form>
    </PopupForm>
  );
}

