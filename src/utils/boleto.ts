import { toIsoDate } from "./dates";

/**
 * Leitura de boletos (padrão FEBRABAN). O código de barras tem 44 dígitos; a
 * linha digitável, 47 (boleto bancário) ou 48 (contas de consumo e tributos).
 */
export type Boleto = {
  /** Código de barras, 44 dígitos. */
  barcode: string;
  /** Linha digitável, para colar no app do banco. */
  line: string;
  /** Em reais; `null` quando o boleto não traz o valor. */
  amount: number | null;
  /** "yyyy-MM-dd"; `null` quando não vem no código (contas de consumo, por exemplo). */
  dueDate: string | null;
};

function mod10(digits: string) {
  let sum = 0;
  let weight = 2;
  for (let i = digits.length - 1; i >= 0; i--) {
    const product = Number(digits[i]) * weight;
    sum += product > 9 ? product - 9 : product;
    weight = weight === 2 ? 1 : 2;
  }
  return (10 - (sum % 10)) % 10;
}

/** Soma com pesos de 2 a 9, da direita para a esquerda. */
function mod11Rest(digits: string) {
  let sum = 0;
  let weight = 2;
  for (let i = digits.length - 1; i >= 0; i--) {
    sum += Number(digits[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  return sum % 11;
}

const DAY = 86_400_000;

/**
 * O fator de vencimento conta dias desde 07/10/1997 e só tem 4 dígitos: em
 * 22/02/2025 voltou para 1000. Um mesmo fator vale para duas datas, então
 * fica a mais próxima de hoje.
 */
function dueDateFromFactor(factor: number, today: Date) {
  if (factor < 1000) return null;
  const first = Date.UTC(1997, 9, 7) + factor * DAY;
  const second = Date.UTC(2025, 1, 22) + (factor - 1000) * DAY;
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const time = Math.abs(first - now) < Math.abs(second - now) ? first : second;
  const utc = new Date(time);
  return toIsoDate(new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate()));
}

function parseBank(barcode: string, today: Date): Boleto | null {
  const withoutDigit = barcode.slice(0, 4) + barcode.slice(5);
  const check = 11 - mod11Rest(withoutDigit);
  if (Number(barcode[4]) !== (check > 9 ? 1 : check)) return null;

  const free = barcode.slice(19);
  const fields = [barcode.slice(0, 4) + free.slice(0, 5), free.slice(5, 15), free.slice(15, 25)];
  const cents = Number(barcode.slice(9, 19));
  return {
    barcode,
    line: fields.map((f) => f + mod10(f)).join("") + barcode[4] + barcode.slice(5, 19),
    amount: cents > 0 ? cents / 100 : null,
    dueDate: dueDateFromFactor(Number(barcode.slice(5, 9)), today),
  };
}

function parseUtility(barcode: string): Boleto | null {
  const kind = barcode[2];
  if (!"6789".includes(kind)) return null;
  const useMod10 = kind === "6" || kind === "7";
  const digit = (value: string) => {
    if (useMod10) return mod10(value);
    const rest = mod11Rest(value);
    return rest < 2 ? 0 : 11 - rest;
  };
  if (Number(barcode[3]) !== digit(barcode.slice(0, 3) + barcode.slice(4))) return null;

  const blocks = [0, 11, 22, 33].map((start) => barcode.slice(start, start + 11));
  const cents = Number(barcode.slice(4, 15));
  return {
    barcode,
    line: blocks.map((b) => b + digit(b)).join(""),
    // 7 e 9 trazem uma quantidade de referência no lugar do valor em reais.
    amount: (kind === "6" || kind === "8") && cents > 0 ? cents / 100 : null,
    dueDate: null,
  };
}

/** Lê o código de barras ou a linha digitável; `null` se não for um boleto válido. */
export function parseBoleto(value: string, today = new Date()): Boleto | null {
  const d = value.replace(/\D/g, "");
  let barcode: string;
  if (d.length === 44) {
    barcode = d;
  } else if (d.length === 47) {
    barcode = d.slice(0, 4) + d.slice(32, 47) + d.slice(4, 9) + d.slice(10, 20) + d.slice(21, 31);
  } else if (d.length === 48 && d[0] === "8") {
    barcode = [0, 12, 24, 36].map((start) => d.slice(start, start + 11)).join("");
  } else {
    return null;
  }

  const boleto = barcode[0] === "8" ? parseUtility(barcode) : parseBank(barcode, today);
  // Linha digitada: confere também os dígitos verificadores de cada campo.
  if (boleto && d.length !== 44 && boleto.line !== d) return null;
  return boleto;
}

const LINE_LABEL = "Linha digitável: ";

/** Guarda a linha na observação da conta, para copiar na hora de pagar. */
export const withBoletoLine = (notes: string, line: string) =>
  [notes.trim(), `${LINE_LABEL}${line}`].filter(Boolean).join("\n");

/** Linha digitável guardada na observação, se houver. */
export function boletoLineFromNotes(notes: string) {
  const match = /Linha digitável:\s*(\d{47,48})\b/.exec(notes ?? "");
  return match?.[1] ?? null;
}
