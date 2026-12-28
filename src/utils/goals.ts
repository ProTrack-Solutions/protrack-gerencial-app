import { isAxiosError } from "axios";

import type { PillTone } from "@/components/ui/status-pill";
import type { Goal, GoalMetric } from "@/interfaces/goals.interface";
import { getApiErrorMessage } from "@/service/api.service";
import { formatCurrency, formatNumber } from "@/utils/format";

export const GOAL_METRIC_LABEL: Record<GoalMetric, string> = {
  revenue: "Faturamento",
  sales_count: "Quantidade de vendas",
};

/** "R$ 1.234,56" ou "35 vendas" */
export function formatGoalValue(metric: GoalMetric, value: number) {
  if (metric === "revenue") return formatCurrency(value);
  const rounded = Math.round(value);
  return `${formatNumber(rounded)} ${rounded === 1 ? "venda" : "vendas"}`;
}

/** Situação da meta; no mês corrente vale a projeção pelo ritmo atual. */
export function goalStatus(goal: Goal): { label: string; tone: PillTone; color: string } {
  const p = goal.progress;
  if (p.reached) return { label: "Atingida", tone: "success", color: "#10B981" };
  if (p.status === "upcoming") return { label: "Não iniciada", tone: "neutral", color: "#94A3B8" };
  if (p.status === "finished") return { label: "Não atingida", tone: "danger", color: "#F43F5E" };
  return p.projected_percent >= 100
    ? { label: "No ritmo", tone: "brand", color: "#4896EA" }
    : { label: "Abaixo do ritmo", tone: "warning", color: "#F59E0B" };
}

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

/** Date -> "2026-12" */
export const toMonth = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  return toMonth(new Date(y, m - 1 + delta, 1));
}

/** "2026-12" -> "Dezembro de 2026" */
export function formatMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return MONTHS[m - 1] ? `${MONTHS[m - 1]} de ${y}` : month;
}

export function getGoalErrorMessage(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    if (error.response?.status === 409) return "Já existe uma meta desse tipo neste mês. Edite a meta existente.";
    if (error.response?.status === 404) return "Meta não encontrada. Ela pode ter sido excluída.";
    if (error.response?.status === 422) return "O usuário selecionado não está ativo.";
  }
  return getApiErrorMessage(error, fallback);
}
