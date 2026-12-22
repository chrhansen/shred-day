import { File } from "expo-file-system";
import { Platform } from "react-native";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import { offline } from "../lib/offline";
import { saveOriginal } from "../services/save-original";
import { shred } from "../services/shred";

const mockDelete = jest.fn();
jest.mock("expo-file-system", () => ({
  Paths: { document: "file:///documents", cache: "file:///cache" },
  File: Object.assign(jest.fn((...parts: string[]) => ({
    uri: parts.join("/"), exists: true, size: 12, delete: mockDelete,
  })), { downloadFileAsync: jest.fn() }),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "unique" }));
jest.mock("expo-media-library", () => ({ Asset: { create: jest.fn() }, requestPermissionsAsync: jest.fn() }));
jest.mock("../lib/offline", () => ({ offline: { isActiveOwner: jest.fn() } }));
jest.mock("../services/shred", () => ({ shred: { originalPhoto: jest.fn() } }));

const photo = { id: "pho_1", filename: "powder.heic", preview_url: "https://example.test/preview",
  full_url: "file:///documents/journal/usr_1/downloads/pho_1.jpg" };
const original = { url: "https://example.test/original", byte_size: 12, content_type: "image/heic" };
beforeEach(() => {
  jest.clearAllMocks();
  (requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  (shred.originalPhoto as jest.Mock).mockResolvedValue(original);
  jest.mocked(offline.isActiveOwner).mockReturnValue(true);
});
afterEach(() => jest.restoreAllMocks());

test.each([[29, 1], [30, 0], [36, 0]])("Android API %i asks only when the legacy writer needs permission", async (version, prompts) => {
  jest.replaceProperty(Platform, "OS", "android");
  jest.spyOn(Platform, "Version", "get").mockReturnValue(version);
  expect(await saveOriginal("usr_1", photo)).toBe("saved");
  expect(requestPermissionsAsync).toHaveBeenCalledTimes(prompts);
  if (prompts) expect(requestPermissionsAsync).toHaveBeenCalledWith(true);
});

test.each(["local_photo_a", "pho_1"])("saves a retained original offline, including after upload (%s)", async id => {
  const uri = "file:///documents/journal/usr_1/local_photo_a.jpg";
  expect(await saveOriginal("usr_1", { ...photo, id, full_url: uri })).toBe("saved");
  expect(Asset.create).toHaveBeenCalledWith(uri);
  expect(shred.originalPhoto).not.toHaveBeenCalled();
  expect(mockDelete).not.toHaveBeenCalled();
});

test("downloads the owner's HEIC instead of the cached display JPEG and cleans up", async () => {
  expect(await saveOriginal("usr_1", photo)).toBe("saved");
  expect(requestPermissionsAsync).toHaveBeenCalledWith(true);
  expect(shred.originalPhoto).toHaveBeenCalledWith(photo.id);
  const uri = "file:///cache/Shred-Day-unique.heic";
  expect(File.downloadFileAsync).toHaveBeenCalledWith(original.url, expect.objectContaining({ uri }));
  expect(Asset.create).toHaveBeenCalledWith(uri);
  expect(mockDelete).toHaveBeenCalledTimes(1);
});

test("never downloads when add-only access is denied", async () => {
  (requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
  expect(await saveOriginal("usr_1", photo)).toBe("denied");
  expect(shred.originalPhoto).not.toHaveBeenCalled();
  expect(Asset.create).not.toHaveBeenCalled();
});

test("cleans up an interrupted download without saving a partial file", async () => {
  (shred.originalPhoto as jest.Mock).mockResolvedValue({ ...original, byte_size: 30 });
  await expect(saveOriginal("usr_1", photo)).rejects.toThrow("Incomplete download");
  expect(Asset.create).not.toHaveBeenCalled();
  expect(mockDelete).toHaveBeenCalledTimes(1);
});

test("does not save after an account switch", async () => {
  jest.mocked(offline.isActiveOwner).mockReturnValueOnce(true).mockReturnValueOnce(false);
  expect(await saveOriginal("usr_1", photo)).toBe("canceled");
  expect(Asset.create).not.toHaveBeenCalled();
  expect(mockDelete).toHaveBeenCalledTimes(1);
});
