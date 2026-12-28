import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { AppState, Linking, Pressable, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { BrandColor } from "@/constants/theme";
import { haptics } from "@/utils/haptics";
import { getPushPermission, registerForPush } from "@/utils/push-notifications";

/** Aparece só para quem bloqueou as notificações, com atalho para os ajustes do celular. */
export function PushDisabledCard() {
  const [disabled, setDisabled] = useState(false);

  useEffect(() => {
    let wasDisabled = false;
    const check = async () => {
      const denied = (await getPushPermission().catch(() => "granted")) === "denied";
      // Voltou dos ajustes com a permissão ligada: registra o aparelho na hora.
      if (wasDisabled && !denied) registerForPush();
      wasDisabled = denied;
      setDisabled(denied);
    };
    check();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => subscription.remove();
  }, []);

  if (!disabled) return null;

  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        Linking.openSettings();
      }}
      accessibilityRole="button"
      className="flex-row items-center gap-three rounded-three bg-brand-soft p-three active:opacity-85"
    >
      <Ionicons name="notifications-off-outline" size={22} color={BrandColor} />
      <View className="flex-1 gap-half">
        <ThemedText type="smallBold">Notificações desativadas</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" className="text-xs">
          Toque para ativar nos ajustes do celular e receber os avisos na hora.
        </ThemedText>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#8A94A6" />
    </Pressable>
  );
}
