import { Platform } from "react-native";
import { randomUUID } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import { offline } from "../lib/offline";
import { isLocalPhoto, retainedOriginal } from "../lib/offline-photos";
import type { Photo } from "../lib/types";
import { shred } from "./shred";

export async function saveOriginal(owner: string, photo: Photo) {
  // Expo MediaLibrary uses its legacy file writer through Android 10.
  if (Platform.OS === "ios" || (Platform.OS === "android" && Platform.Version < 30)) {
    if (!(await requestPermissionsAsync(true)).granted) return "denied";
  }
  if (!offline.isActiveOwner(owner)) return "canceled";
  const local = retainedOriginal(owner, photo);
  if (local) {
    await Asset.create(local.uri);
    return "saved";
  }
  if (isLocalPhoto(photo.id)) return "missing";

  const original = await shred.originalPhoto(photo.id);
  const extension = original.content_type.match(/^image\/(jpeg|png|heic|heif|avif|webp|gif|tiff|bmp)$/)?.[1];
  if (!extension) return "unsupported";
  const temporary = new File(Paths.cache, `Shred-Day-${randomUUID()}.${extension}`);
  try {
    await File.downloadFileAsync(original.url, temporary);
    if (!offline.isActiveOwner(owner)) return "canceled";
    if (!temporary.size || temporary.size !== original.byte_size) throw new Error("Incomplete download");
    await Asset.create(temporary.uri);
    return "saved";
  } finally {
    if (temporary.exists) temporary.delete();
  }
}
