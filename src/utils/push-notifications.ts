import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { RegisterPushToken } from "@/service/push-token.service";

/** Mesmo canal que a API informa no envio (protrack-api: push_notifications). */
const ANNOUNCEMENTS_CHANNEL = "avisos";

export type PushPermission = "granted" | "denied" | "undetermined";

// Com o app aberto o aviso também aparece no topo da tela.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function getPushPermission(): Promise<PushPermission> {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (granted) return "granted";
  return canAskAgain ? "undetermined" : "denied";
}

/**
 * Pede a permissão (só na primeira vez) e registra o aparelho na API. Falhas não
 * atrapalham o uso do app: o registro é refeito na próxima abertura.
 *
 * O listener de token precisa passar o que recebeu: buscar o token de novo ali
 * dispararia o próprio listener, em laço.
 */
export async function registerForPush(devicePushToken?: Notifications.DevicePushToken) {
  try {
    // No Android 13+ a permissão só é pedida depois que existe um canal.
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(ANNOUNCEMENTS_CHANNEL, {
        name: "Avisos da empresa",
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    let permission = await getPushPermission();
    if (permission === "undetermined") {
      await Notifications.requestPermissionsAsync();
      permission = await getPushPermission();
    }
    if (permission !== "granted") return;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken });
    await RegisterPushToken(data, Platform.OS === "ios" ? "ios" : "android");
  } catch (error) {
    if (__DEV__) console.warn("Notificações não registradas:", error);
  }
}

/** Ao sair, o aparelho deixa de receber mesmo se a API não responder ao logout. */
export async function unregisterFromPush() {
  try {
    await Notifications.unregisterForNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
  } catch {
    // Sem push neste aparelho: não há o que desligar.
  }
}
