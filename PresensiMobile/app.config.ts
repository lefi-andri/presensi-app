import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
  const production = process.env.EAS_BUILD_PROFILE === "production";
  if (production && !apiUrl.startsWith("https://")) {
    throw new Error("Build production memerlukan EXPO_PUBLIC_API_URL dengan HTTPS.");
  }
  const localHttp = !production;
  return {
    ...config,
    extra: { ...config.extra, allowHttpApi: localHttp },
    name: config.name ?? "hadir.",
    slug: config.slug ?? "new-app",
    android: {
      ...config.android,
      ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
    },
    ios: {
      ...config.ios,
      infoPlist: {
        ...config.ios?.infoPlist,
        ...(localHttp ? { NSAppTransportSecurity: { NSAllowsArbitraryLoads: true, NSAllowsLocalNetworking: true } } : {}),
      },
    },
    plugins: [
      ...(config.plugins ?? []).filter(plugin => (typeof plugin === "string" ? plugin : plugin[0]) !== "expo-build-properties"),
      ["expo-build-properties", { android: { usesCleartextTraffic: localHttp } }],
    ],
  };
};
