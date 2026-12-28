import {
  CreateSaleRequest,
  CreateSaleResponse,
  Customer,
  PaginatedResponse,
  Product,
  SaleListParams,
  SaleListResponse,
  UpdateSaleRequest,
} from "@/interfaces/sale.interface";
import { apiClient } from "./api.service";
import { shareApiFile } from "./file.service";
import { toApiPayload } from "@/utils/normalize";

const PAGE_SIZE = 20;

export const SearchCustomers = async (search: string, signal?: AbortSignal) => {
  const response = await apiClient.get<PaginatedResponse<Customer>>("/customers/list", {
    params: { search, page: 1, perPage: PAGE_SIZE, orderBy: "asc", status: "active" },
    signal,
  });
  return response.data.data ?? [];
};

export const SearchProducts = async (search: string, signal?: AbortSignal) => {
  const response = await apiClient.get<PaginatedResponse<Product>>("/product/company", {
    params: { search, page: 1, perPage: PAGE_SIZE, orderBy: "asc" },
    signal,
  });
  return response.data.data ?? [];
};

export const CreateSale = async (params: CreateSaleRequest) => {
  const response = await apiClient.post<CreateSaleResponse>("/sales", toApiPayload(params));
  return response.data;
};

export const UpdateSale = async (id: string, params: UpdateSaleRequest) => {
  await apiClient.put(`/sales/${id}`, params);
};

/** Cancela a venda: devolve o estoque e cancela as parcelas em aberto. */
export const DeleteSale = async (id: string) => {
  await apiClient.delete(`/sales/${id}`);
};

/** Recibo ou carnê em PDF, direto na folha de compartilhamento. */
export const ShareSaleFile = (id: string, kind: "receipt" | "booklet") =>
  shareApiFile(`/sales/${id}/${kind}`, {
    format: "pdf",
    fileName: `${kind === "receipt" ? "recibo" : "carne"}-${id.slice(0, 8)}`,
  });

export const ListSales = async (params: SaleListParams, signal?: AbortSignal) => {
  const response = await apiClient.get<SaleListResponse>("/sales/complete", {
    params: {
      page: params.page,
      perPage: params.perPage,
      search: params.search,
      sortBy: "sale_at",
      orderBy: params.orderBy,
      ...(params.saleStatus && { saleStatus: params.saleStatus }),
      ...(params.paymentMethod && { paymentMethod: params.paymentMethod }),
      ...(params.saleStartDate && { saleStartDate: params.saleStartDate }),
    },
    signal,
  });
  return response.data;
};
