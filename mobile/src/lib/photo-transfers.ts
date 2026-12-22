import { requireNativeModule } from "expo";
import { randomUUID } from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import { AppState, Platform } from "react-native";
import { ApiClient, ApiError } from "./api";
import { isLocalPhoto, relativePhotoUri, resolvePhotoUri } from "./offline-photos";
import type { Change, OfflineStore, LocalPhoto } from "./offline-store";
import type { Day, Photo } from "./types";

type Rendered = { preview: string; full: string; taken_at?: string; latitude?: string; longitude?: string };
type Renderer = { prepare(source: string, directory: string): Promise<Rendered>;
  beginTransferTime(): Promise<void>; endTransferTime(): Promise<void> };
const renderer = () => requireNativeModule<Renderer>("DayPhotos");
export const transferTime = {
  begin: () => Platform.OS === "ios" && renderer().beginTransferTime(),
  end: () => Platform.OS === "ios" && renderer().endTransferTime(),
};
type Reservation = { id: string; upload_id: string };
type Transfer = { owner: string; store: OfflineStore; client: ApiClient; active: () => boolean };

function inaccessiblePhoto(message: string) {
  // iOS may protect the file while the device is locked.
  return AppState.currentState === "active" ? new ApiError(message, 422) : new Error("Retry when the device is unlocked.");
}
async function uploadPrepared(client: ApiClient, local: LocalPhoto): Promise<Photo> {
  const uri = resolvePhotoUri(local.uri);
  const source = new File(uri);
  if (!source.exists) throw inaccessiblePhoto("The photo is missing from this device. Edit the day to remove or replace it.");
  const directory = new Directory(Paths.cache, "day-photo-" + randomUUID());
  directory.create();
  try {
    let images: Rendered;
    try { images = await renderer().prepare(uri, directory.uri); }
    catch { throw inaccessiblePhoto("This photo could not be prepared. Edit the day to remove or replace it."); }
    const form = new FormData();
    form.append("original", source);
    form.append("original_filename", local.filename || source.name);
    form.append("preview", new File(images.preview));
    form.append("full", new File(images.full));
    for (const key of ["taken_at", "latitude", "longitude"] as const) {
      if (images[key] !== undefined) form.append(key, images[key]);
    }
    return await client.request<Photo>("/api/v1/mobile/photo_uploads/" + local.id, { method: "PUT", body: form });
  } finally { if (directory.exists) directory.delete(); }
}

export async function serverPhotoIds(change: Change, transfer: Transfer) {
  const { owner, store, client, active } = transfer;
  const ids = new Map<string, string>();
  const missing = [];
  for (const id of change.body.photo_ids.filter(isLocalPhoto)) {
    const existing = await store.get<Photo>(owner, "photo:" + id);
    if (existing) { ids.set(id, existing.id); continue; }
    const local = change.photos.find(photo => photo.id === id);
    if (!local) throw new ApiError("A local photo is missing. Edit the day to remove it.", 422);
    if (Platform.OS === "ios") { missing.push(id); continue; }
    const source = new File(resolvePhotoUri(local.uri));
    if (!source.exists) throw inaccessiblePhoto("The photo is missing from this device. Edit the day to remove or replace it.");
    const form = new FormData();
    form.append("file", source); form.append("upload_id", id);
    const photo = await client.request<Photo>("/api/v1/photos", { method: "POST", body: form });
    await store.guardedPut(owner, "photo:" + id, photo, active);
    ids.set(id, photo.id);
  }
  for (let start = 0; start < missing.length; start += 100) {
    const reserved = await client.request<Reservation[]>("/api/v1/mobile/photo_uploads", {
      method: "POST", body: { upload_ids: missing.slice(start, start + 100) } });
    for (const photo of reserved) ids.set(photo.upload_id, photo.id);
  }
  return change.body.photo_ids.map(id => {
    if (!isLocalPhoto(id)) return id;
    const reserved = ids.get(id);
    if (!reserved) throw new Error("The photo reservation was incomplete.");
    return reserved;
  });
}

export async function finishDayPhotos(day: Day, change: Change, transfer: Transfer): Promise<Day> {
  const { owner, store, client, active } = transfer;
  const completed = new Map<string, Photo>();
  for (const local of change.photos) {
    if (!active()) throw new Error("Your sign-in changed.");
    let photo = await store.get<Photo>(owner, "photo:" + local.id);
    if (!photo) {
      photo = await uploadPrepared(client, local);
      await store.guardedPut(owner, "photo:" + local.id, photo, active);
    }
    await store.guardedPut(owner, "image:" + photo.id, relativePhotoUri(local.uri), active);
    completed.set(photo.id, photo);
  }
  return { ...day, photos: day.photos.map(photo => completed.get(photo.id) || photo) };
}
