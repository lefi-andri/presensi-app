import { fetch } from "expo/fetch";
import Constants from "expo-constants";

export const DEFAULT_API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/+$/, "");
let apiUrl = DEFAULT_API_URL;
export const getApiUrl = () => apiUrl;
export function normalizeApiUrl(value: string): string {
  let url: URL;
  try { url = new URL(value.trim()); }
  catch { throw new Error("URL API tidak valid. Contoh: http://192.168.1.10:8000/api/v1"); }
  if (!/^https?:$/.test(url.protocol) || !url.hostname || url.username || url.password || url.search || url.hash) {
    throw new Error("Gunakan URL HTTP/HTTPS tanpa akun, parameter, atau tanda #.");
  }
  if (Constants.expoConfig?.extra?.allowHttpApi === false && url.protocol !== "https:") {
    throw new Error("Aplikasi production memerlukan URL API dengan HTTPS.");
  }
  const path = url.pathname.replace(/\/+$/, "");
  url.pathname = path.endsWith("/api/v1") ? path : path.endsWith("/api") ? `${path}/v1` : `${path}/api/v1`;
  return url.toString().replace(/\/+$/, "");
}
export function setApiUrl(value: string) {
  const next = normalizeApiUrl(value);
  if (next !== apiUrl) token = null;
  apiUrl = next;
}
let token: string | null = null;
let onUnauthorized: (() => void) | undefined;
export const setApiToken = (value: string | null) => { token = value; };
export const setUnauthorizedHandler = (handler?: () => void) => { onUnauthorized = handler; };
export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Terjadi kesalahan. Silakan coba lagi.";
}
export type Page<T> = { data: T[]; meta: { current_page: number; last_page: number; total: number } };
export async function api<T>(path: string, options: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.form ? 45000 : 20000);
  const sentToken = token;
  const sentUrl = apiUrl;
  try {
    const response = await fetch(`${sentUrl}${path}`, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(sentToken ? { Authorization: `Bearer ${sentToken}` } : {}),
        ...(!options.form && options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: options.form ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      credentials: "omit", signal: controller.signal,
    });
    const payload = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 && sentToken && sentToken === token && sentUrl === apiUrl) onUnauthorized?.();
      const errors = payload?.errors as Record<string, string[]> | undefined;
      const detail = errors ? Object.values(errors).flat().join("\n") : null;
      throw new ApiError(detail || payload?.message || `Permintaan gagal (${response.status}).`, response.status);
    }
    if (response.status !== 204 && (payload === null || typeof payload !== "object")) {
      throw new ApiError(options.form
        ? "Respons server tidak valid. Periksa Riwayat sebelum mencoba mengirim presensi lagi."
        : "Respons server tidak valid. Silakan coba lagi atau hubungi admin.", response.status);
    }
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) {
      throw new Error(options.form
        ? "Waktu pengiriman presensi habis. Periksa Riwayat sebelum mencoba lagi, karena presensi mungkin sudah diterima server."
        : `Waktu tunggu server habis (${sentUrl}). Periksa koneksi dan URL API, lalu coba lagi.`);
    }
    if (error instanceof Error && /Unsupported FormData|Could not read|Failed to read/i.test(error.message)) {
      throw new Error("Selfie gagal dikirim. Ambil ulang GPS dan selfie, lalu coba lagi.");
    }
    throw new Error(`Server tidak dapat dihubungi (${sentUrl}). Periksa koneksi dan URL API. Untuk HP, gunakan IP komputer pada Wi-Fi yang sama.`);
  } finally { clearTimeout(timeout); }
}

