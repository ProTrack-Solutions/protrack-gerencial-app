import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { RegistersBar } from "@/components/cash-register/registers-bar";
import { ThemedText } from "@/components/themed-text";
import { useCashRegister } from "@/hooks/use-cash-register";
import { useFocusReload } from "@/hooks/use-focus-reload";
import { formatTime } from "@/utils/dates";

/** Mostra em qual caixa a venda vai entrar, ou avisa que ele está fechado. */
export function RegisterStatus() {
  const cash = useCashRegister();
  useFocusReload(cash.reload);

  if (cash.needsChoice) {
    return <RegistersBar registers={cash.registers} needsChoice onChoose={cash.choose} />;
  }
  if (cash.loading || cash.error || !cash.register) return null;

  const openedAt = cash.current?.session.opened_at;
  return (
    <Pressable
      onPress={() => router.push("/caixa")}
      accessibilityRole="button"
      className={`flex-row items-center gap-two rounded-three border px-three py-two active:opacity-70 ${
        openedAt ? "border-line bg-paper" : "border-amber-300 bg-amber-50"
      }`}
    >
      {openedAt ? (
        <View className="h-2 w-2 rounded-full bg-emerald-500" />
      ) : (
        <Ionicons name="lock-closed-outline" size={18} color="#B45309" />
      )}
      <ThemedText type="small" className={`flex-1 ${openedAt ? "text-muted" : "text-amber-800"}`}>
        {openedAt
          ? `${cash.register.name} aberto desde ${formatTime(openedAt)}`
          : `${cash.register.name} está fechado. Abra o caixa para a venda entrar no fechamento.`}
      </ThemedText>
      <Ionicons name="chevron-forward" size={16} color="#8A94A6" />
    </Pressable>
  );
}
