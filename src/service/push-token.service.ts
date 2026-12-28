import { apiClient } from "./api.service";

/** Liga este aparelho ao usuário logado; vale enquanto a sessão do app estiver ativa. */
export const RegisterPushToken = async (token: string, platform: "ios" | "android"): Promise<void> => {
  await apiClient.put("/push-tokens", { token, platform });
};
