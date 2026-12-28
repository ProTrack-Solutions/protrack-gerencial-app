import { Ionicons } from "@expo/vector-icons";
import { isAxiosError } from "axios";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { GradientButton } from "@/components/login/gradient-button";
import { TextField } from "@/components/login/text-field";
import { FieldError } from "@/components/product/form-field";
import { ThemedText } from "@/components/themed-text";
import { ScreenHeader } from "@/components/ui/screen-header";
import { BrandColor } from "@/constants/theme";
import { getApiErrorMessage } from "@/service/api.service";
import { ForgotPassword } from "@/service/auth.service";
import { haptics } from "@/utils/haptics";
import { isValidEmail } from "@/utils/masks";

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (!isValidEmail(email.trim())) {
      haptics.warning();
      setError("Informe um e-mail válido.");
      return;
    }
    setError(undefined);
    setSending(true);
    try {
      await ForgotPassword(email);
      haptics.success();
      setSent(true);
    } catch (e) {
      haptics.error();
      setError(
        isAxiosError(e) && e.response?.status === 429
          ? "Muitas tentativas. Tente novamente em alguns minutos."
          : getApiErrorMessage(e, "Não foi possível enviar o e-mail. Tente novamente."),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <View className="flex-1 bg-paper">
      <ScreenHeader title="Recuperar senha" subtitle="Enviamos um link para o seu e-mail." leading={{ type: "back", onPress: router.back }} />
      <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-content gap-four self-center p-four">
          {sent ? (
            <>
              <Ionicons name="mail-open-outline" size={40} color={BrandColor} />
              <ThemedText className="text-lg font-bold">Confira seu e-mail</ThemedText>
              <ThemedText themeColor="textSecondary">
                Se houver uma conta com {email.trim()}, você vai receber um link para criar uma nova senha. Veja também a
                caixa de spam.
              </ThemedText>
              <GradientButton label="Voltar para o login" onPress={router.back} />
            </>
          ) : (
            <>
              <ThemedText themeColor="textSecondary">
                Informe o e-mail da sua conta. Enviaremos um link para você criar uma nova senha.
              </ThemedText>
              <TextField
                label="E-mail"
                icon="mail-outline"
                placeholder="seu@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
                onSubmitEditing={submit}
              />
              <FieldError message={error} />
              <GradientButton label={sending ? "Enviando..." : "Enviar link"} icon="send-outline" disabled={sending} onPress={submit} />
            </>
          )}
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}
