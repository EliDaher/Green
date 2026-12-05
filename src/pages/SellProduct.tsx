import { decimal, roundNumber } from "@/lib/numbers";
import AddCustomerForm from '@/components/Customers/AddCustomerForm'
import { DataTable } from '@/components/dashboard/DataTable'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import ProductsTable from '@/components/sellProduct/ProductsTable'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import FormInput from '@/components/ui/custom/FormInput'
import { customerSummaryKey } from '@/services/customer'
import { useCustomerPage } from "@/hooks/useCustomerPage";
import getAllProducts from '@/services/products'
import { sell, sellProducts } from '@/services/transaction'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import CashboxSelector from '@/components/FinancialStatement/CashboxSelector'
import { CashboxId } from '@/services/cashboxes'
import api from "@/lib/axios";

export default function SellProduct() {

  const [isOpen, setIsOpen] = React.useState(false)
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [productTableVersion, setProductTableVersion] = useState(0);
  const [discount, setDiscount] = useState('');
  const [Amount, setAmount] = useState('');
  const [finalAmount, setFinalAmount] = useState(0);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>();
  const [isDebt, setIsDebt] = useState<'cash' | 'part' | 'debt'>('cash');
  const [partValue, setPartValue] = useState('');
  const [operationDate, setOperationDate] = useState('');
  const queryClient = useQueryClient();
  const [currency, setCurrency] = useState('')
  const [exchangeRate, setExchangeRate] = useState(1)
  const [cashboxId, setCashboxId] = useState<CashboxId>('cash')


  const sellProductMutation = useMutation({
      mutationFn: (dataToSend: sell) => sellProducts({ newSell: dataToSend }),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: customerSummaryKey });
        toast.success("تم بيع المنتج بنجاح!");

        setSelectedProducts([]);
        setProductTableVersion(version => version + 1);
        void queryClient.invalidateQueries({ queryKey: ["products-table"] });
        setDiscount('');
        setAmount('');
        setFinalAmount(0);
        setSelectedCustomerId(undefined);
        setIsDebt('cash');
        setPartValue('');
        setOperationDate('');

        queryClient.invalidateQueries({
          queryKey: ['sells-table'],
        });
      },
      onError: (error) => {
        console.error(error);
        toast.error(error instanceof Error ? error.message : "حدث خطأ أثناء بيع المنتج");
      }
  });



  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ["products-table"],
    queryFn: getAllProducts,
  });
  const { data: holds, isError: holdsError } = useQuery<[string, number][]>({
    queryKey: ["quotes", "availability"],
    queryFn: async () => (await api.get("/api/quotes/availability")).data,
    refetchInterval: 30_000,
  });
  const reserved = new Map(holds);
  const availableProducts = (products || []).map(p => ({
    ...p, quantity: Math.max(0, roundNumber(decimal(p.quantity || 0).minus(reserved.get(JSON.stringify([p.warehouse, p.id])) || 0))),
  }));

  useEffect(() => {
    setFinalAmount(roundNumber(decimal(Amount || 0).minus(roundNumber(discount || 0))))
  }, [discount, Amount]);

  const { data: customers, isLoading: customersLoading, controls } = useCustomerPage();
  const customerColumns = [
    { key: "id", label: "الرمز", sortable: true, hidden: true },
    { key: "name", label: "الاسم", sortable: true },
    { key: "number", label: "الرقم", sortable: true },
  ];

  
  return (
    <DashboardLayout>
      <Card>
        <CardHeader>
          <h1 className='text-2xl font-bold'>بيع المنتجات</h1>
        </CardHeader>
        <CardContent className='grid grid-cols-1 md:grid-cols-3 gap-2'>
          <div className='md:col-span-1'>
            <DataTable
              title='الزبائن'
              titleButton={<AddCustomerForm
                isOpen={isOpen}
                setIsOpen={setIsOpen}
                className='w-full mb-2'
              />}
              columns={customerColumns || []}
              data={customers?.items ?? []}
              isLoading={customersLoading}
              remote={controls}
              onRowClick={(row) => setSelectedCustomerId(previous => previous === row.id ? undefined : row.id)}
              getRowClassName={(row) =>
                selectedCustomerId === row.id
                  ? "bg-green-50 hover:bg-green-100"
                  : ""
              }
            />
          </div>
          <div className='md:col-span-2'>
            {holdsError && <p role="alert">تعذّر تحميل الكميات المحجوزة.</p>}
            <ProductsTable 
              key={productTableVersion}
              products={availableProducts} 
              setAmount={setAmount}
              onChange={(selected) => setSelectedProducts(selected)}
            />
          </div>

          <form
            className='md:col-span-3 mt-8 grid grid-cols-1 md:grid-cols-2 gap-3'
          >

            <FormInput
              label='الحسم'
              id='discount-amount'
              type='text'
              value={discount}
              onChange={e => setDiscount(e.target.value)}
            />

            <FormInput
              label='السعر النهائي'
              id='discount-amount'
              type='text'
              value={finalAmount.toString()}
              disabled
            />

            <FormInput
              label="تاريخ العملية (اختياري)"
              id="operation-date"
              type="date"
              value={operationDate}
              onChange={(e) => setOperationDate(e.target.value)}
            />

            <div className='grid grid-cols-3 gap-2 md:col-span-2'>
            
              <Button onClick={()=>{setIsDebt('cash')}} className='col-span-1' variant={isDebt === 'cash' ? 'default' : 'outline'} type="button">نقدا</Button>
              <Button onClick={()=>{setIsDebt('part')}} className='col-span-1' variant={isDebt === 'part' ? 'default' : 'outline'} type="button">جزئي</Button>
              <Button onClick={()=>{setIsDebt('debt')}} className='col-span-1' variant={isDebt === 'debt' ? 'default' : 'outline'} type="button">دين</Button>

            </div>
            
            {isDebt === 'part' && <FormInput
              id='partPayment'
              label="قيمة الدفعة"
              value={partValue.toString()}
              onChange={(e) => setPartValue(e.target.value)}
            />}

            
            {!(isDebt == 'debt') && <> 
            <div className="md:col-span-2">
              <CashboxSelector cashboxId={cashboxId} onCashboxChange={setCashboxId} currency={currency || "USD"} onCurrencyChange={setCurrency} />
            </div>
            <FormInput
              id='exchangeRate'
              label="سعر الصرف"
              value={currency == 'USD' ? 1 : exchangeRate}
              onChange={(e) => setExchangeRate(Number(e.target.value))}
              disabled={currency === "USD"}
            /></>}
            
            <Button 
              className='w-full md:col-span-2'
              variant='accent'
              disabled={productsLoading || !holds || sellProductMutation.isPending}
              onClick={(e) => {
                e.preventDefault()

                if(!selectedCustomerId){
                  toast.error('الرجاء التأكد من اختيار زبون')
                  return
                }
                
                sellProductMutation.mutate({
                  customerId: selectedCustomerId ?? "نقدي",
                  totalPrice: finalAmount,
                  discount: roundNumber(discount || 0),
                  products: selectedProducts,
                  paymentStatus: isDebt === 'cash' ? 'cash' : isDebt === 'part' ? 'part' : 'debt',
                  remainingDebt: isDebt === 'cash' ? 0 : isDebt === 'part' ? roundNumber(decimal(finalAmount).minus(currency == 'USD' ? roundNumber(partValue || 0) : roundNumber(decimal(roundNumber(partValue || 0)).div(roundNumber(exchangeRate))))) : finalAmount,
                  currency: currency,
                  exchangeRate: exchangeRate,
                  amount_base: roundNumber(decimal(finalAmount).times(roundNumber(exchangeRate))),
                  cashboxId,
                  partValue: Number(partValue),
                  ...(operationDate ? { date: operationDate } : {}),
                })

              }}
            >اتمام عملية البيع</Button>
          </form>
        </CardContent>
      </Card>
    </DashboardLayout>
  )
}
