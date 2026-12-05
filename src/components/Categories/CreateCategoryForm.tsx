import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createCategory, Category } from "@/services/categories";
import { queryKeys } from "@/lib/queryKeys";
import PopupForm from "@/components/ui/custom/PopupForm";
import FormInput from "@/components/ui/custom/FormInput";
import { Button } from "@/components/ui/button";

type CreateCategoryFormProps = {
  isOpen: boolean;
  setIsOpen: (value: boolean) => void;
  onCreated?: (category: Category) => void;
};

export default function CreateCategoryForm({
  isOpen,
  setIsOpen,
  onCreated,
}: CreateCategoryFormProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const mutation = useMutation({
    mutationFn: createCategory,
    onSuccess: (category) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.categories });
      toast.success("تمت إضافة الصنف بنجاح");
      setName("");
      setError("");
      setIsOpen(false);
      onCreated?.(category);
    },
    onError: (requestError: any) => {
      const message = requestError?.response?.data?.message || "تعذر إضافة الصنف";
      setError(message);
      toast.error(message);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const normalizedName = name.trim().replace(/\s+/g, " ");
    if (!normalizedName) {
      setError("اسم الصنف مطلوب");
      return;
    }
    mutation.mutate(normalizedName);
  };

  return (
    <PopupForm
      trigger={<></>}
      title="إضافة صنف جديد"
      isOpen={isOpen}
      setIsOpen={setIsOpen}
    >
      <form dir="rtl" onSubmit={submit} className="space-y-4">
        <FormInput
          label="اسم الصنف"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError("");
          }}
          error={error}
          autoFocus
        />
        <Button className="w-full" type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "جارٍ الإضافة..." : "إضافة الصنف"}
        </Button>
      </form>
    </PopupForm>
  );
}
