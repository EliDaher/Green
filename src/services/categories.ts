import apiClient from "@/lib/axios";

export interface Category {
  id: string;
  name: string;
  createdDate: string;
}

export async function getAllCategories(): Promise<Category[]> {
  const response = await apiClient.get("/api/categories");
  return response.data;
}

export async function createCategory(name: string): Promise<Category> {
  const response = await apiClient.post("/api/categories", { name });
  return response.data.data;
}
