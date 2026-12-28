import type {
  CreateGoalParams,
  GoalsUsersProgressResponse,
  MyGoalsResponse,
  UpdateGoalParams,
} from "@/interfaces/goals.interface";

import { apiClient } from "./api.service";

/** Metas da empresa e do próprio usuário (qualquer perfil). */
export const GetMyGoals = async (month?: string, signal?: AbortSignal) =>
  (await apiClient.get<MyGoalsResponse>("/goals/me", { params: { month }, signal })).data;

/** Acompanhamento da empresa e de cada usuário (ADMIN). */
export const GetGoalsUsersProgress = async (month: string, signal?: AbortSignal) =>
  (await apiClient.get<GoalsUsersProgressResponse>("/goals/users", { params: { month }, signal })).data;

export const CreateGoal = async (params: CreateGoalParams) => {
  await apiClient.post("/goals", params);
};

export const UpdateGoal = async (id: string, params: UpdateGoalParams) => {
  await apiClient.put(`/goals/${id}`, params);
};

export const DeleteGoal = async (id: string) => {
  await apiClient.delete(`/goals/${id}`);
};
