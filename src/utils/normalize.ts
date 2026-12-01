/**
 * Padrão de dados entre front e API.
 *
 * A API grava (e devolve):
 *   - CPF/CNPJ/CEP: só dígitos            → "12345678909", "01310100"
 *   - telefone: só dígitos com DDI 55      → "5511987654321"
 *   - e-mail: minúsculo, sem espaços
 *   - texto: sem espaços sobrando
 *
 * No front:
 *   - máscaras de digitação/exibição ficam em `utils/masks`
 *   - `toApi*` → converte o valor do formulário para o formato da API
 */

export const onlyDigits = (v: string | null | undefined): string =>
  (v ?? "").replace(/\D/g, "");

// ─── Para enviar à API ───────────────────────────────────────────────────────

export const toApiText = (v: string | null | undefined): string =>
  (v ?? "").replace(/\s+/g, " ").trim();

export const toApiEmail = (v: string | null | undefined): string =>
  (v ?? "").replace(/\s+/g, "").toLowerCase();

export const toApiDigits = onlyDigits;

/** Telefone só com dígitos e DDI 55 (números com DDD ganham o 55) */
export const toApiPhone = (v: string | null | undefined): string => {
  const d = onlyDigits(v).replace(/^0+/, "");
  return d.length === 10 || d.length === 11 ? `55${d}` : d;
};

export const toApiUF = (v: string | null | undefined): string => {
  const t = toApiText(v);
  return t.length === 2 ? t.toUpperCase() : t;
};

// ─── Links ───────────────────────────────────────────────────────────────────

/** Link do WhatsApp; aceita o número com ou sem DDI */
export const whatsappUrl = (phone: string | null | undefined, text?: string) =>
  `https://wa.me/${toApiPhone(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** Link de ligação; aceita o número com ou sem DDI */
export const telUrl = (phone: string | null | undefined) => {
  const d = toApiPhone(phone);
  return d.startsWith("55") ? `tel:+${d}` : `tel:${d}`;
};

// ─── Payload ─────────────────────────────────────────────────────────────────

/** Regra de cada campo enviado à API (mesmos nomes do JSON do back) */
const FIELD_RULES: Record<string, (v: string) => string> = {
  cpf: toApiDigits,
  document: toApiDigits,
  tax_id: toApiDigits,
  buyer_document: toApiDigits,
  address_zipcode: toApiDigits,
  postal_code: toApiDigits,
  whatsapp: toApiPhone,
  mobile_phone: toApiPhone,
  home_phone: toApiPhone,
  phone: toApiPhone,
  email: toApiEmail,
  address_state: toApiUF,
  state: toApiUF,
  name: toApiText,
  full_name: toApiText,
  trade_name: toApiText,
  rg: toApiText,
  address_street: toApiText,
  address_number: toApiText,
  address_complement: toApiText,
  address_neighborhood: toApiText,
  address_city: toApiText,
  address_country: toApiText,
  address_line_1: toApiText,
  address_line_2: toApiText,
  number: toApiText,
  neighborhood: toApiText,
  city: toApiText,
  country: toApiText,
};

/**
 * Devolve uma cópia do payload com cada campo conhecido no formato da API.
 * Objetos aninhados (ex: cadastro com `user` e `company`) também são tratados.
 */
export function toApiPayload<T>(payload: T): T {
  if (Array.isArray(payload)) return payload.map(toApiPayload) as T;
  if (!payload || typeof payload !== "object") return payload;

  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    const rule = FIELD_RULES[key];
    if (typeof value === "string" && rule) out[key] = rule(value);
    else if (value && typeof value === "object" && !(value instanceof Date))
      out[key] = toApiPayload(value);
    else out[key] = value;
  }
  return out as T;
}

