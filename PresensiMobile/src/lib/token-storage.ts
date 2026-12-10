import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
const key = "presensi.session";
export async function readToken(): Promise<string | null> {
  if (Platform.OS === "web") return typeof window === "undefined" ? null : window.sessionStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}
export async function saveToken(token: string | null) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      if (token) window.sessionStorage.setItem(key, token);
      else window.sessionStorage.removeItem(key);
    }
    return;
  }
  if (token) await SecureStore.setItemAsync(key, token);
  else await SecureStore.deleteItemAsync(key);
}
