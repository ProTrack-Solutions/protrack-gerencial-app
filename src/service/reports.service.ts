import type { GetReportParams, ReportResponse } from "@/interfaces/reports.interface";

import { apiClient } from "./api.service";
import { shareApiFile } from "./file.service";

export const GetReport = async (params: GetReportParams, signal?: AbortSignal) => {
  const response = await apiClient.get<ReportResponse>("/reports", { params: { ...params, format: "json" }, signal });
  return response.data;
};

export const ShareReportFile = (params: GetReportParams, format: "pdf" | "xlsx", fileName: string) =>
  shareApiFile("/reports", { params: { ...params, format }, format, fileName });
