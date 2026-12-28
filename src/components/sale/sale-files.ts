import { Alert } from "react-native";

import { getApiErrorMessage } from "@/service/api.service";
import { ShareSaleFile } from "@/service/sale.service";
import { haptics } from "@/utils/haptics";

/** Abre o compartilhamento do recibo ou do carnê e avisa se falhar. */
export async function shareSaleFile(saleId: string, kind: "receipt" | "booklet") {
  try {
    await ShareSaleFile(saleId, kind);
  } catch (error) {
    haptics.error();
    Alert.alert(
      kind === "receipt" ? "Erro ao gerar o recibo" : "Erro ao gerar o carnê",
      getApiErrorMessage(error, "Tente novamente em instantes."),
    );
  }
}
