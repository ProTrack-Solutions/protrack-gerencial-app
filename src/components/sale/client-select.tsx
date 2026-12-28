import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import { BottomSheet } from "@/components/sale/bottom-sheet";
import { NewCustomerSheet } from "@/components/sale/new-customer-sheet";
import { ListState } from "@/components/sale/list-state";
import { SearchInput } from "@/components/sale/search-input";
import { ThemedText } from "@/components/themed-text";
import { BrandColor } from "@/constants/theme";
import { useRemoteSearch } from "@/hooks/use-remote-search";
import { Customer } from "@/interfaces/sale.interface";
import { SearchCustomers } from "@/service/sale.service";
import { maskCpf } from "@/utils/masks";

type ClientSelectProps = {
  value: Customer | null;
  onChange: (customer: Customer | null) => void;
  /** Mensagem de validação exibida abaixo do campo. */
  error?: string;
  /** Permite cadastrar um cliente sem sair da tela. */
  allowCreate?: boolean;
};

export function ClientSelect({ value, onChange, error, allowCreate }: ClientSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const { results, loading, error: loadError } = useRemoteSearch(query, open, SearchCustomers);

  const select = (customer: Customer | null) => {
    onChange(customer);
    setOpen(false);
    setQuery("");
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        className="flex-row items-center justify-between rounded-two bg-paper px-three py-three active:bg-surface"
        style={{ borderWidth: 1, borderColor: error ? "#DC2626" : "#DEE5ED" }}
        accessibilityRole="button"
      >
        <View className="flex-1 gap-half">
          <ThemedText>{value?.full_name ?? "Selecione o cliente"}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" className="text-xs">
            {value ? (value.cpf && maskCpf(value.cpf)) || "Cliente identificado" : "Venda sem identificação do cliente"}
          </ThemedText>
        </View>
        <Ionicons name="chevron-down" size={18} color="#566176" />
      </Pressable>
      {error && (
        <ThemedText type="small" className="text-xs" style={{ color: "#DC2626" }}>
          {error}
        </ThemedText>
      )}

      <BottomSheet visible={open} title="Selecionar cliente" onClose={() => setOpen(false)}>
        <SearchInput
          placeholder="Nome, CPF, e-mail ou telefone"
          value={query}
          onChangeText={setQuery}
        />
        {allowCreate && (
          <Pressable
            onPress={() => setCreating(true)}
            accessibilityRole="button"
            className="flex-row items-center gap-two py-three active:opacity-60"
          >
            <Ionicons name="person-add-outline" size={18} color={BrandColor} />
            <ThemedText type="smallBold" className="text-brand">
              Cadastrar novo cliente
            </ThemedText>
          </Pressable>
        )}
        <FlatList
          data={loading ? [] : results}
          keyExtractor={(c) => c.id}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <ClientRow
              title="Sem cliente"
              subtitle="Venda sem identificação do cliente"
              selected={value === null}
              onPress={() => select(null)}
            />
          }
          ListEmptyComponent={
            <ListState
              loading={loading}
              error={loadError}
              emptyMessage="Nenhum cliente encontrado."
            />
          }
          renderItem={({ item }) => (
            <ClientRow
              title={item.full_name}
              subtitle={item.cpf ? maskCpf(item.cpf) : undefined}
              selected={value?.id === item.id}
              onPress={() => select(item)}
            />
          )}
        />
        {creating && (
          <NewCustomerSheet
            initialSearch={query}
            onClose={() => setCreating(false)}
            onCreated={(customer) => {
              setCreating(false);
              select(customer);
            }}
          />
        )}
      </BottomSheet>
    </>
  );
}

function ClientRow({
  title,
  subtitle,
  selected,
  onPress,
}: {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center justify-between py-three active:opacity-60"
      style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: "#DEE5ED" }}
    >
      <View className="flex-1 gap-half">
        <ThemedText>{title}</ThemedText>
        {subtitle ? (
          <ThemedText type="small" themeColor="textSecondary" className="text-xs">
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      {selected && <Ionicons name="checkmark-circle" size={20} color={BrandColor} />}
    </Pressable>
  );
}
