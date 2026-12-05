import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { getAllCategories } from "@/services/categories";

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: getAllCategories,
    staleTime: 1000 * 60 * 5,
  });
}
