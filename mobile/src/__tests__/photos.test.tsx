import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import { useDayPhotos } from "../hooks/use-day-photos";
import { stagePhoto, discardLocalPhoto } from "../lib/offline-photos";
jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  UIImagePickerPreferredAssetRepresentationMode: { Current: "current" },
}));
jest.mock("../lib/offline-photos", () => ({ stagePhoto: jest.fn(), discardLocalPhoto: jest.fn() }));
jest.mock("../contexts/auth", () => ({ useAuth: () => ({ user: { id: "usr_1" } }) }));
const asset = { uri: "file:///ski.jpg", width: 100, height: 100 };
const photo = {
  id: "photo_1",
  preview_url: null,
  full_url: "file:///documents/journal/usr_1/photo.jpg",
  filename: "ski.jpg",
};
beforeEach(() => {
  jest.resetAllMocks();
  (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
    canceled: false,
    assets: [asset],
  });
});
test("failed local copies are identified explicitly and can be retried", async () => {
  (stagePhoto as jest.Mock)
    .mockRejectedValueOnce(new Error("Connection lost"))
    .mockResolvedValueOnce(photo);
  const { result } = await renderHook(useDayPhotos);
  await act(async () => {
    await result.current.pick(false);
  });
  expect((await result.current.attachmentsForSave()).failed).toBe(true);
  expect(result.current.photos[0].status).toBe("failed");
  await act(async () => {
    await result.current.retry(result.current.photos[0]);
  });
  expect((await result.current.attachmentsForSave()).failed).toBe(false);
  expect(result.current.photos[0].id).toBe(photo.id);
});
test("canceling an editor cleans up newly copied photos and keeps original attachments", async () => {
  (stagePhoto as jest.Mock).mockResolvedValue(photo);
  const { result, unmount } = await renderHook(useDayPhotos);
  await act(async () => {
    result.current.load([{ ...photo, id: "original" }]);
    await result.current.pick(false);
  });
  await unmount();
  expect(discardLocalPhoto).toHaveBeenCalledWith(photo.full_url);
  expect(discardLocalPhoto).not.toHaveBeenCalledWith("original");
});
test("saved photos survive editor unmount", async () => {
  (stagePhoto as jest.Mock).mockResolvedValue(photo);
  const { result, unmount } = await renderHook(useDayPhotos);
  await act(async () => {
    await result.current.pick(false);
  });
  await act(() => result.current.commit());
  await unmount();
  expect(discardLocalPhoto).not.toHaveBeenCalled();
});
test("a late copy is removed if its editor was closed while copying", async () => {
  let finish!: (value: unknown) => void;
  (stagePhoto as jest.Mock).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { result, unmount } = await renderHook(useDayPhotos);
  let pending!: Promise<void>;
  await act(() => {
    pending = result.current.pick(false);
  });
  await waitFor(() => expect(stagePhoto).toHaveBeenCalled());
  await unmount();
  await act(async () => {
    finish(photo);
    await pending;
  });
  expect(discardLocalPhoto).toHaveBeenCalledWith(photo.full_url);
});
test("denied camera permission explains the next step without opening the camera", async () => {
  (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: false,
  });
  const { result } = await renderHook(useDayPhotos);
  await act(async () => {
    await result.current.pick(true);
  });
  expect((result.current.error as Error).message).toContain("Enable it in Settings");
  expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
});
test("a second library tap cannot open another picker while selection is pending", async () => {
  let finish!: (value: unknown) => void;
  (ImagePicker.launchImageLibraryAsync as jest.Mock).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  const { result } = await renderHook(useDayPhotos);
  let pending!: Promise<void>;
  await act(() => { pending = result.current.pick(false); });
  await act(async () => { await result.current.pick(false); });
  expect(result.current.picking).toBe(true);
  expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
  await act(async () => { finish({ canceled: true }); await pending; });
  expect(result.current.picking).toBe(false);
});
test("duplicate retry taps cannot copy the same failed photo twice", async () => {
  let finish!: (value: unknown) => void;
  (stagePhoto as jest.Mock).mockRejectedValueOnce(new Error("Connection lost"));
  const { result } = await renderHook(useDayPhotos);
  await act(async () => { await result.current.pick(false); });
  (stagePhoto as jest.Mock).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  let pending!: Promise<void>;
  await act(() => { pending = result.current.retry(result.current.photos[0]); });
  expect(result.current.retry(result.current.photos[0])).toBe(pending);
  expect(stagePhoto).toHaveBeenCalledTimes(2);
  await act(async () => { finish(photo); await pending; });
  expect(result.current.photos).toHaveLength(1);
  expect(result.current.picking).toBe(false);
});
test("initial edit attachments are ready immediately and removing them does not delete the saved originals", async () => {
  const original = { ...photo, id: "original" };
  const { result, unmount } = await renderHook(() => useDayPhotos([original]));
  expect(result.current.photos[0].id).toBe("original");
  expect(result.current.picking).toBe(false);
  await act(() => result.current.remove(result.current.photos[0]));
  await unmount();
  expect(discardLocalPhoto).not.toHaveBeenCalled();
});
