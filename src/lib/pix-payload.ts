// PIX EMV Payload Generator
// Generates a valid BR Code (EMV) payload for static PIX payments

function removeAccents(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function sanitizePixText(value: string, maxLength: number): string {
  return removeAccents(value)
    .toUpperCase()
    .replace(/[^A-Z0-9 $%*+\-./:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function pad(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

function crc16(str: string): string {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) {
        crc = (crc << 1) ^ 0x1021;
      } else {
        crc = crc << 1;
      }
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export interface PixPayloadOptions {
  /** PIX key (CPF, CNPJ, email, phone, or random key) */
  pixKey: string;
  /** Merchant name (max 25 chars) */
  merchantName: string;
  /** Merchant city (max 15 chars) */
  merchantCity: string;
  /** Amount in BRL (optional for static PIX) */
  amount?: number;
  /** Transaction description (optional) */
  description?: string;
  /** Transaction ID (optional, max 25 chars) */
  txId?: string;
}

export function generatePixPayload(options: PixPayloadOptions): string {
  const { pixKey, merchantName, merchantCity, amount } = options;

  const safeName = sanitizePixText(merchantName, 25);
  const safeCity = sanitizePixText(merchantCity, 15);

  // Formato mínimo e mais compatível para PIX estático
  let payload = pad("00", "01");

  let merchantAccount = "";
  merchantAccount += pad("00", "br.gov.bcb.pix");
  merchantAccount += pad("01", pixKey.trim());
  payload += pad("26", merchantAccount);

  payload += pad("52", "0000");
  payload += pad("53", "986");

  if (typeof amount === "number" && Number.isFinite(amount) && amount > 0) {
    payload += pad("54", amount.toFixed(2));
  }

  payload += pad("58", "BR");
  payload += pad("59", safeName);
  payload += pad("60", safeCity);

  // Para PIX estático, usar *** maximiza compatibilidade entre bancos
  payload += pad("62", pad("05", "***"));

  payload += "6304";
  payload += crc16(payload);

  return payload;
}
