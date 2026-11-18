/// <reference types="astro/client" />

type D1Database = import("@cloudflare/workers-types").D1Database;

interface CloudflareEnv {
  DB?: D1Database;
  PENDAFTARAN_AKTIF?: string;
  EMAIL_PENERIMA?: string;
  EMAIL_PENGIRIM?: string;
  EMAIL_API_KEY?: string;
  RESEND_API_KEY?: string;
  EMAIL_API_URL?: string;
  WHATSAPP_TUJUAN_SEMENTARA?: string;
  [key: string]: unknown;
}

declare module "cloudflare:workers" {
  export const env: CloudflareEnv;
}

declare namespace App {
  interface Locals {
    session?: import("./lib/auth").SessionData;
    admin?: {
      id?: number | null;
      username: string;
      nama_tampilan: string;
      peran: "admin" | "superadmin";
    };
    impersonator?: {
      akun_id: number;
      username: string;
      nama_tampilan: string;
      mulai: string;
      alasan: string;
    } | null;
  }
}
