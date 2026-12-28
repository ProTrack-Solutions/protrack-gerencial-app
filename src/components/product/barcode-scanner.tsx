import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, type BarcodeType } from "expo-camera";
import { useRef, useState } from "react";
import { Linking, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GradientButton } from "@/components/login/gradient-button";
import { ThemedText } from "@/components/themed-text";
import { Gradients } from "@/constants/theme";

const PRODUCT_TYPES: BarcodeType[] = ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39", "itf14"];
/** Boletos usam Interleaved 2 of 5: no iOS e no Android o `itf14` lê os dois. */
const BOLETO_TYPES: BarcodeType[] = ["itf14"];

/** No modo contínuo, espera antes de aceitar o mesmo código de novo. */
const REPEAT_DELAY = 1800;

type BarcodeScannerProps = {
  visible: boolean;
  onClose: () => void;
  onScanned: (barcode: string) => void;
  /** `boleto` procura só o código de barras de boletos. */
  kind?: "product" | "boleto";
  /** Continua lendo depois de cada código (quem chama decide quando fechar). */
  continuous?: boolean;
  /** Ignora leituras que não interessam (ex.: outro código impresso na folha). */
  accept?: (barcode: string) => boolean;
  /** Retorno das leituras no modo contínuo, ex.: "Camiseta P adicionada". */
  message?: { text: string; error?: boolean } | null;
};

export function BarcodeScanner({
  visible,
  onClose,
  onScanned,
  kind = "product",
  continuous,
  accept,
  message,
}: BarcodeScannerProps) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  // O callback dispara várias vezes por segundo; aceita só a primeira leitura.
  const lastRef = useRef<{ code: string; at: number } | null>(null);

  const handleShow = () => {
    lastRef.current = null;
    setTorch(false);
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  };

  const handleScan = (code: string) => {
    if (!code || (accept && !accept(code))) return;
    const last = lastRef.current;
    const now = Date.now();
    if (last) {
      if (!continuous) return;
      if (last.code === code && now - last.at < REPEAT_DELAY) {
        // Enquanto o código continua na mira, não conta de novo.
        last.at = now;
        return;
      }
    }
    lastRef.current = { code, at: now };
    onScanned(code);
  };

  return (
    <Modal visible={visible} animationType="slide" onShow={handleShow} onRequestClose={onClose}>
      <View className="flex-1 bg-black">
        {permission?.granted ? (
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: kind === "boleto" ? BOLETO_TYPES : PRODUCT_TYPES }}
            onBarcodeScanned={({ data }) => handleScan(data)}
          />
        ) : (
          <View className="flex-1 items-center justify-center gap-three px-five">
            <Ionicons name="camera-outline" size={40} color="#ffffff" />
            <ThemedText className="text-center text-white">
              Precisamos de acesso à câmera para ler o código de barras.
            </ThemedText>
            {permission?.canAskAgain !== false ? (
              <GradientButton
                label="Permitir câmera"
                colors={Gradients.primary}
                onPress={requestPermission}
                className="self-stretch"
              />
            ) : (
              <GradientButton
                label="Abrir configurações do aparelho"
                colors={Gradients.primary}
                onPress={() => Linking.openSettings()}
                className="self-stretch"
              />
            )}
          </View>
        )}

        {permission?.granted && (
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center px-three">
            <View className={`rounded-three border-2 border-white ${kind === "boleto" ? "h-28 w-full" : "h-40 w-72"}`} />
            <ThemedText type="small" className="mt-three text-center text-white">
              {kind === "boleto"
                ? "Enquadre o código de barras inteiro do boleto"
                : "Aponte para o código de barras"}
            </ThemedText>
          </View>
        )}

        <View className="absolute left-four right-four flex-row justify-between" style={{ top: insets.top + 16 }}>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Fechar leitor"
            className="h-10 w-10 items-center justify-center rounded-full bg-black/50"
          >
            <Ionicons name="close" size={22} color="#ffffff" />
          </Pressable>
          {permission?.granted && (
            <Pressable
              onPress={() => setTorch((on) => !on)}
              hitSlop={8}
              accessibilityRole="switch"
              accessibilityState={{ checked: torch }}
              accessibilityLabel="Lanterna"
              className={`h-10 w-10 items-center justify-center rounded-full ${torch ? "bg-white" : "bg-black/50"}`}
            >
              <Ionicons name={torch ? "flash" : "flash-outline"} size={20} color={torch ? "#000000" : "#ffffff"} />
            </Pressable>
          )}
        </View>

        {continuous && (
          <View className="absolute left-four right-four gap-three" style={{ bottom: insets.bottom + 24 }}>
            {message && (
              <View className={`rounded-three px-three py-three ${message.error ? "bg-danger" : "bg-emerald-600"}`}>
                <ThemedText type="smallBold" className="text-center text-white" accessibilityLiveRegion="polite">
                  {message.text}
                </ThemedText>
              </View>
            )}
            <GradientButton label="Concluir leitura" icon="checkmark" colors={Gradients.primary} onPress={onClose} />
          </View>
        )}
      </View>
    </Modal>
  );
}
