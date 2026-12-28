import { useState } from "react";
import { Alert, View } from "react-native";

import { FieldError, FormInput, FormLabel } from "@/components/product/form-field";
import { FormSheet } from "@/components/ui/form-sheet";
import type { Customer } from "@/interfaces/sale.interface";
import { getApiErrorMessage } from "@/service/api.service";
import { CreateCustomer } from "@/service/customer.service";
import { haptics } from "@/utils/haptics";
import { isValidCpf, isValidEmail, maskCpf, maskDate, maskPhone, parseBrDate } from "@/utils/masks";
import { onlyDigits } from "@/utils/normalize";

type Fields = "name" | "cpf" | "birth" | "email" | "whatsapp";

type NewCustomerSheetProps = {
  /** O que foi digitado na busca: vira CPF, e-mail ou nome. */
  initialSearch: string;
  onClose: () => void;
  onCreated: (customer: Customer) => void;
};

function initialForm(search: string): Record<Fields, string> {
  const text = search.trim();
  const isCpf = onlyDigits(text).length === 11 && !/[a-z]/i.test(text);
  const isEmail = text.includes("@");
  return {
    name: isCpf || isEmail ? "" : text.replace(/\d/g, ""),
    cpf: isCpf ? maskCpf(text) : "",
    email: isEmail ? text : "",
    birth: "",
    whatsapp: "",
  };
}

/** Cadastro só com o obrigatório, para não sair da venda. */
export function NewCustomerSheet({ initialSearch, onClose, onCreated }: NewCustomerSheetProps) {
  const [form, setForm] = useState(() => initialForm(initialSearch));
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [saving, setSaving] = useState(false);

  const set = (field: Fields, mask?: (v: string) => string) => (value: string) => {
    setForm((f) => ({ ...f, [field]: mask ? mask(value) : value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const submit = async () => {
    const birthDate = parseBrDate(form.birth);
    const phone = onlyDigits(form.whatsapp);
    const next: typeof errors = {};
    if (form.name.trim().length < 2) next.name = "Informe o nome completo.";
    if (!isValidCpf(form.cpf)) next.cpf = "Informe um CPF válido.";
    if (!birthDate) next.birth = "Informe uma data válida.";
    if (!isValidEmail(form.email.trim())) next.email = "Informe um e-mail válido.";
    if (phone && phone.length < 10) next.whatsapp = "Informe o DDD e o número.";
    setErrors(next);
    if (Object.keys(next).length > 0 || !birthDate) return haptics.warning();

    setSaving(true);
    try {
      const id = await CreateCustomer({
        full_name: form.name,
        birth_date: birthDate,
        cpf: form.cpf,
        rg: "",
        marital_status: "",
        gender: "NOT_SAY",
        whatsapp: form.whatsapp,
        mobile_phone: "",
        home_phone: "",
        email: form.email,
        address_street: "",
        address_number: "",
        address_complement: "",
        address_neighborhood: "",
        address_city: "",
        address_state: "",
        address_zipcode: "",
        address_country: "Brasil",
      });
      haptics.success();
      onCreated({
        id,
        full_name: form.name.trim(),
        cpf: onlyDigits(form.cpf),
        email: form.email.trim(),
        mobile_phone: "",
        balance_due: 0,
      });
    } catch (error) {
      haptics.error();
      Alert.alert("Erro ao cadastrar", getApiErrorMessage(error, "Não foi possível cadastrar o cliente."));
      setSaving(false);
    }
  };

  return (
    <FormSheet
      visible
      title="Novo cliente"
      subtitle="Só o essencial. O resto dá para completar depois."
      icon="person-add-outline"
      onClose={onClose}
      submit={{ label: saving ? "Cadastrando..." : "Cadastrar e usar", icon: "checkmark", onPress: submit, loading: saving }}
    >
      <View className="gap-two">
        <FormLabel label="Nome completo" required />
        <FormInput value={form.name} onChangeText={set("name")} autoCapitalize="words" autoComplete="off" error={errors.name} />
        <FieldError message={errors.name} />
      </View>
      <View className="gap-two">
        <FormLabel label="CPF" required />
        <FormInput value={form.cpf} onChangeText={set("cpf", maskCpf)} keyboardType="number-pad" placeholder="000.000.000-00" error={errors.cpf} />
        <FieldError message={errors.cpf} />
      </View>
      <View className="gap-two">
        <FormLabel label="Data de nascimento" required />
        <FormInput value={form.birth} onChangeText={set("birth", maskDate)} keyboardType="number-pad" placeholder="dd/mm/aaaa" error={errors.birth} />
        <FieldError message={errors.birth} />
      </View>
      <View className="gap-two">
        <FormLabel label="E-mail" required />
        <FormInput
          value={form.email}
          onChangeText={set("email")}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="cliente@email.com"
          error={errors.email}
        />
        <FieldError message={errors.email} />
      </View>
      <View className="gap-two">
        <FormLabel label="WhatsApp" />
        <FormInput value={form.whatsapp} onChangeText={set("whatsapp", maskPhone)} keyboardType="phone-pad" placeholder="(00) 00000-0000" error={errors.whatsapp} />
        <FieldError message={errors.whatsapp} />
      </View>
    </FormSheet>
  );
}
