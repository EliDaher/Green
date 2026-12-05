import { expect, it, vi } from "vitest";
import apiClient from "@/lib/axios";
import { getCustomerById } from "./customer";

vi.mock("@/lib/axios", () => ({ default: { post: vi.fn() } }));

it("sends the customer ID from the details route as a string", async () => {
  const response = { data: { id: "customer-1", name: "مشترك", payments: [], purchases: [] } };
  vi.mocked(apiClient.post).mockResolvedValueOnce({ data: response });

  await expect(getCustomerById("customer-1")).resolves.toEqual(response);
  expect(apiClient.post).toHaveBeenCalledWith("/api/customers/byId", { id: "customer-1" });
});

it("preserves the 404 response so the details page can show a missing customer", async () => {
  const error = { response: { status: 404 } };
  vi.mocked(apiClient.post).mockRejectedValueOnce(error);

  await expect(getCustomerById("missing")).rejects.toBe(error);
});
