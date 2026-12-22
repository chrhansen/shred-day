import type { ExpoConfig } from "expo/config";
const bundleId = process.env.EXPO_PUBLIC_BUNDLE_ID || "day.shred";
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const config: ExpoConfig = {
  name: "Shred.Day",
  slug: "shred-day",
  owner: "shred-day",
  version: "1.0.5",
  scheme: "shredday",
  orientation: "portrait",
  userInterfaceStyle: "light",
  icon: "./assets/icon.png",
  ios: {
    bundleIdentifier: bundleId,
    deploymentTarget: "16.4",
    supportsTablet: false,
    usesAppleSignIn: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      ...(process.env.APP_ENV === "development"
        ? { NSAppTransportSecurity: { NSAllowsLocalNetworking: true } }
        : {}),
    },
    associatedDomains: process.env.APPLE_TEAM_ID ? ["applinks:shred.day"] : [],
  },
  android: { package: bundleId },
  plugins: [
    "expo-router",
    "expo-font",
    "expo-image",
    "expo-localization",
    "expo-secure-store",
    "expo-sqlite",
    "expo-asset",
    "expo-apple-authentication",
    [
      "expo-media-library",
      {
        photosPermission: "Choose photos to remember your ski days.",
        savePhotosPermission: "Save original ski-day photos to your photo library.",
        granularPermissions: [],
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission: "Choose photos to remember your ski days.",
        cameraPermission: "Take a photo for your ski-day log.",
        microphonePermission: false,
      },
    ],
    [
      "expo-splash-screen",
      {
        backgroundColor: "#FFFFFF",
        image: "./assets/icon.png",
        imageWidth: 140,
      },
    ],
    ...(googleIosClientId
      ? ([
          [
            "@react-native-google-signin/google-signin",
            { iosUrlScheme: googleIosClientId.split(".").reverse().join(".") },
          ],
        ] as NonNullable<ExpoConfig["plugins"]>)
      : []),
  ],
  extra: { eas: { projectId: "5843dd0e-9c9d-417c-baef-abcea92c179f" } },
};
export default config;
