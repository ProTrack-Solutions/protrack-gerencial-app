import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";

import { registerForPush } from "@/utils/push-notifications";

/**
 * Registra o aparelho e abre o aviso quando a notificação é tocada, inclusive
 * com o app fechado. Fica na área logada: sem sessão, o toque espera o login.
 */
export function usePushNotifications() {
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    registerForPush();
    // O sistema pode trocar o token do aparelho com o app aberto.
    const subscription = Notifications.addPushTokenListener((token) => registerForPush(token));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const data = response?.notification.request.content.data;
    if (data?.type !== "announcement" || typeof data.announcement_id !== "string") return;
    // Consumido: não abre de novo quando o usuário sair e entrar.
    Notifications.clearLastNotificationResponse();
    router.push({ pathname: "/avisos", params: { id: data.announcement_id } });
  }, [response]);
}
