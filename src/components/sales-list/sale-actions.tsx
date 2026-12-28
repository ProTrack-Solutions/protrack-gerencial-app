import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, View } from "react-native";

import { shareSaleFile } from "@/components/sale/sale-files";
import { ThemedText } from "@/components/themed-text";
import type { SaleListItem } from "@/interfaces/sale.interface";
import { getApiErrorMessage } from "@/service/api.service";
import { DeleteSale } from "@/service/sale.service";
import { haptics } from "@/utils/haptics";

import { EditSaleSheet } from "./edit-sale-sheet";
import { hasCustomer } from "./sale-status";

/** Prazo da API para alterar a venda (domain.SaleUpdateWindow). */
const UPDATE_WINDOW = 2 * 60 * 60 * 1000;

type SaleActionsProps = { item: SaleListItem; onClose: () => void; onChanged: () => void };

export function SaleActions({ item, onClose, onChanged }: SaleActionsProps) {
  const { sale } = item;
  const [busy, setBusy] = useState<"receipt" | "booklet" | "cancel" | null>(null);
  const [editing, setEditing] = useState(false);
  const [openedAt] = useState(() => Date.now());

  const canceled = sale.sale_status === "canceled";
  // Venda com devolução ou criada por uma troca não pode ser alterada nem cancelada.
  const locked = (sale.returned_total ?? 0) > 0 || Boolean(sale.is_exchange_sale);
  const canEdit =
    !canceled &&
    !locked &&
    // Ao refazer as parcelas a API não desconta o vale-troca já usado.
    !sale.credit_amount &&
    hasCustomer(sale.customer_id) &&
    openedAt - new Date(sale.sale_at).getTime() < UPDATE_WINDOW &&
    !item.installment?.some((i) => i.installment_status === "paid" || i.installment_status === "partial");

  const share = async (kind: "receipt" | "booklet") => {
    haptics.tap();
    setBusy(kind);
    await shareSaleFile(sale.sale_id, kind);
    setBusy(null);
  };

  const confirmCancel = () => {
    haptics.warning();
    Alert.alert("Cancelar venda?", "Os produtos voltam ao estoque e as parcelas em aberto são canceladas.", [
      { text: "Voltar", style: "cancel" },
      {
        text: "Cancelar venda",
        style: "destructive",
        onPress: async () => {
          setBusy("cancel");
          try {
            await DeleteSale(sale.sale_id);
            haptics.success();
            onClose();
            onChanged();
          } catch (error) {
            haptics.error();
            Alert.alert("Não foi possível cancelar", getApiErrorMessage(error, "Tente novamente."));
            setBusy(null);
          }
        },
      },
    ]);
  };

  const startReturn = () => {
    onClose();
    // Espera o Modal fechar antes de trocar de tela (Android/Fabric).
    setTimeout(() => router.push({ pathname: "/nova-devolucao", params: { saleId: sale.sale_id } }), 300);
  };

  return (
    <View className="gap-two">
      <View className="flex-row gap-two">
        <ActionButton label="Recibo" icon="receipt-outline" loading={busy === "receipt"} disabled={busy !== null} onPress={() => share("receipt")} />
        {!canceled && sale.payment_method === "installments" && (
          <ActionButton label="Carnê" icon="albums-outline" loading={busy === "booklet"} disabled={busy !== null} onPress={() => share("booklet")} />
        )}
        {!canceled && <ActionButton label="Trocar" icon="return-down-back-outline" disabled={busy !== null} onPress={startReturn} />}
      </View>
      {!canceled && !locked && (
        <View className="flex-row gap-two">
          {canEdit && <ActionButton label="Alterar" icon="create-outline" disabled={busy !== null} onPress={() => setEditing(true)} />}
          <ActionButton label="Cancelar venda" icon="close-circle-outline" danger loading={busy === "cancel"} disabled={busy !== null} onPress={confirmCancel} />
        </View>
      )}
      {locked && !canceled && (
        <ThemedText type="small" themeColor="textSecondary" className="text-xs">
          {sale.is_exchange_sale ? "Venda gerada por uma troca" : "A venda tem trocas ou devoluções"}: não pode ser alterada
          nem cancelada.
        </ThemedText>
      )}
      {editing && (
        <EditSaleSheet
          item={item}
          onClose={() => setEditing(false)}
          onDone={() => {
            setEditing(false);
            onClose();
            onChanged();
          }}
        />
      )}
    </View>
  );
}

function ActionButton({
  label,
  icon,
  onPress,
  loading,
  disabled,
  danger,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      className={`flex-1 flex-row items-center justify-center gap-one rounded-three border py-three active:opacity-70 ${
        danger ? "border-rose-200 bg-rose-50" : "border-line bg-paper"
      }`}
    >
      {loading ? (
        <ActivityIndicator size="small" />
      ) : (
        <>
          <Ionicons name={icon} size={18} color={danger ? "#DC2626" : "#192134"} />
          <ThemedText type="smallBold" className={danger ? "text-danger" : "text-ink"} numberOfLines={1}>
            {label}
          </ThemedText>
        </>
      )}
    </Pressable>
  );
}
