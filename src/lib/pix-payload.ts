// PIX EMV Payload Generator
// Generates a valid BR Code (EMV) payload for static PIX payments

function removeAccents(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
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
  const {
    pixKey,
    merchantName,
    merchantCity,
    amount,
    txId = "***",
  } = options;

  // ID 00 - Payload Format Indicator
  let payload = pad("00", "01");

  // ID 01 - Point of Initiation Method (12 = static QR)
  payload += pad("01", "12");

  // ID 26 - Merchant Account Information (PIX)
  let merchantAccount = "";
  merchantAccount += pad("00", "br.gov.bcb.pix"); // GUI
  merchantAccount += pad("01", pixKey); // Chave PIX
  payload += pad("26", merchantAccount);

  // ID 52 - Merchant Category Code
  payload += pad("52", "0000");

  // ID 53 - Transaction Currency (986 = BRL)
  payload += pad("53", "986");

  // ID 54 - Transaction Amount (optional)
  if (amount && amount > 0) {
    payload += pad("54", amount.toFixed(2));
  }

  // ID 58 - Country Code
  payload += pad("58", "BR");

  // ID 59 - Merchant Name (remove accents/special chars)
  const safeName = removeAccents(merchantName.substring(0, 25).toUpperCase());
  payload += pad("59", safeName);

  // ID 60 - Merchant City (remove accents/special chars)
  const safeCity = removeAccents(merchantCity.substring(0, 15).toUpperCase());
  payload += pad("60", safeCity);

  // ID 62 - Additional Data Field
  const additionalData = pad("05", txId.substring(0, 25));
  payload += pad("62", additionalData);

  // ID 63 - CRC16 (placeholder + calculate)
  payload += "6304";
  const checksum = crc16(payload);
  payload += checksum;

  return payload;
}
