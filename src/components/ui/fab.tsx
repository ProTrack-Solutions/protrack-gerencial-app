import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { haptics } from "@/utils/haptics";

type FabProps = { label: string; icon?: keyof typeof Ionicons.glyphMap; onPress: () => void };

/** Botão flutuante: a ação principal da lista fica no alcance do polegar. */
export function Fab({ label, icon = "add", onPress }: FabProps) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      accessibilityRole="button"
      className="absolute right-four flex-row items-center gap-two rounded-full bg-brand px-four py-three active:opacity-85"
      style={{
        bottom: insets.bottom + 24,
        shadowColor: "#000",
        shadowOpacity: 0.2,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
      }}
    >
      <Ionicons name={icon} size={20} color="#ffffff" />
      <ThemedText type="smallBold" className="text-white">
        {label}
      </ThemedText>
    </Pressable>
  );
}
