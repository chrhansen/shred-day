import { fireEvent, render } from "@testing-library/react-native";
import { Alert, Platform } from "react-native";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { ResortMapCard } from "../components/stats/resort-map-card";
import { showDayActions } from "../hooks/use-day-actions";

jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(), signOut: jest.fn(), signIn: jest.fn() },
  isSuccessResponse: () => true,
}));
jest.mock("expo-constants", () => ({ expoConfig: { extra: { androidMapsConfigured: false } } }));
jest.mock("expo/virtual/env", () => ({ env: { EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: "web-client" } }));
jest.mock("react-native-maps", () => () => { throw new Error("Missing Android Maps key"); });
jest.mock("../services/shred", () => ({ shred: {} }));

beforeEach(() => { jest.replaceProperty(Platform, "OS", "android"); });
afterEach(() => jest.restoreAllMocks());

test("Google sign-in uses the web audience without an iOS client", async () => {
  const { providerProof } = jest.requireActual<typeof import("../lib/provider-login")>("../lib/provider-login");
  (GoogleSignin.signIn as jest.Mock).mockResolvedValue({ data: { idToken: "token" } });
  await expect(providerProof("google")).resolves.toEqual({ provider: "google", identity_token: "token" });
  expect(GoogleSignin.configure).toHaveBeenCalledWith({ webClientId: "web-client" });
  expect(GoogleSignin.hasPlayServices).toHaveBeenCalledWith({ showPlayServicesUpdateDialog: true });
  await expect(providerProof("apple")).rejects.toThrow("unavailable");
});

test("resorts remain selectable without initializing an unconfigured Google map", async () => {
  const view = await render(<ResortMapCard resorts={[
    { name: "Schlick 2000", daysSkied: 1, latitude: 47, longitude: 11 },
    { name: "Stubai", daysSkied: 7, latitude: 46, longitude: 11 },
  ]} />);
  await fireEvent.press(view.getByRole("radio", { name: "Stubai" }));
  expect(view.getByText("7 days")).toBeTruthy();
});

test("all three day actions fit in a dismissible Android alert", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  showDayActions({ share: jest.fn(), edit: jest.fn(), remove: jest.fn() });
  const [, , buttons, options] = alert.mock.calls[0];
  expect(buttons?.map(button => button.text)).toEqual(["Share…", "Edit Day", "Delete Day"]);
  expect(options?.cancelable).toBe(true);
});
