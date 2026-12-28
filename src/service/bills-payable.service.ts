import type {
  BillListParams,
  BillListResponse,
  CreateBillParams,
  PayBillParams,
} from "@/interfaces/bills-payable.interface";

import { apiClient } from "./api.service";

export const ListBillsPayable = async (params: BillListParams, signal?: AbortSignal) => {
  const response = await apiClient.get<BillListResponse>("/bills-payable/list", {
    params: {
      page: params.page,
      perPage: params.perPage,
      search: params.search,
      orderBy: params.status === "paid" ? "desc" : "asc",
      orderField: "due_date",
      ...(params.status && { status: params.status }),
    },
    signal,
  });
  return response.data;
};

export const CreateBillPayable = async (params: CreateBillParams) => {
  await apiClient.post("/bills-payable", params);
};

/** A API sempre marca a conta como paga, mesmo que o valor seja menor. */
export const PayBill = async (id: string, params: PayBillParams) => {
  await apiClient.put(`/bills-payable/pay/${id}`, params);
};

export const ScheduleBill = async (id: string, scheduledDate: string) => {
  await apiClient.put(`/bills-payable/schedule/${id}`, { scheduled_date: scheduledDate });
};
