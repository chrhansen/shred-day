import type { ExpoConfig } from "expo/config";
const bundleId = process.env.EXPO_PUBLIC_BUNDLE_ID || "day.shred";
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const androidMapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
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
  android: {
    package: bundleId,
    allowBackup: false,
    adaptiveIcon: { foregroundImage: "./assets/icon.png", backgroundColor: "#FFFFFF" },
    blockedPermissions: [
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.READ_MEDIA_VIDEO",
      "android.permission.READ_MEDIA_AUDIO",
      "android.permission.ACCESS_COARSE_LOCATION",
      "android.permission.ACCESS_FINE_LOCATION",
      ...(process.env.APP_ENV === "development" ? [] : ["android.permission.SYSTEM_ALERT_WINDOW"]),
    ],
    intentFilters: [{
      action: "VIEW", autoVerify: true,
      category: ["BROWSABLE", "DEFAULT"],
      data: { scheme: "https", host: "shred.day", pathPrefix: "/d/" },
    }],
  },
  plugins: [
    "expo-router",
    [
      "expo-build-properties",
      {
        android: {
          // Room instantiates WorkManager's database by reflection at startup.
          extraProguardRules: "-keep class * extends androidx.room.RoomDatabase { <init>(); }",
        },
      },
    ],
    ["react-native-maps", { androidGoogleMapsApiKey: androidMapsKey }],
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
  extra: {
    androidMapsConfigured: Boolean(androidMapsKey),
    eas: { projectId: "5843dd0e-9c9d-417c-baef-abcea92c179f" },
  },
};
export default config;
