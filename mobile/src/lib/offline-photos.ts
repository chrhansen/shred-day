import { Directory, File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import type { ImagePickerAsset } from "expo-image-picker";
import type { Photo } from "./types";

const prefix = "local_photo_";
export const isLocalPhoto = (id: string) => id.startsWith(prefix);
export function relativePhotoUri(uri: string) {
  const marker = uri.indexOf("/journal/");
  return uri.startsWith("file:") && marker !== -1 ? uri.slice(marker + 1) : uri;
}
export function resolvePhotoUri(uri: string) {
  const relative = relativePhotoUri(uri);
  return relative.startsWith("journal/") ? new File(Paths.document, relative).uri : uri;
}
export function retainedOriginal(owner: string, photo: Photo) {
  const uri = photo.full_url && relativePhotoUri(photo.full_url);
  if (!uri || !uri.startsWith(`journal/${owner}/${prefix}`)) return;
  const file = new File(resolvePhotoUri(uri));
  if (file.exists) return file;
}
export async function stagePhoto(asset: ImagePickerAsset, owner: string): Promise<Photo> {
  const id = prefix + randomUUID();
  const directory = new Directory(Paths.document, "journal", owner);
  directory.create({ intermediates: true, idempotent: true });
  const extension = asset.uri.split("?")[0].match(/\.(\w{1,8})$/)?.[0] || ".jpg";
  const destination = new File(directory, id + extension);
  const source = new File(asset.uri);
  if (source.uri.startsWith(new Directory(Paths.cache, "ImagePicker").uri.replace(/\/$/, "") + "/")) source.moveSync(destination);
  else await source.copy(destination);
  return { id, filename: asset.fileName || destination.name, preview_url: destination.uri, full_url: destination.uri };
}
export function discardLocalPhoto(uri: string | null) {
  if (uri) uri = resolvePhotoUri(uri);
  if (!uri || !uri.startsWith(new Directory(Paths.document, "journal").uri)) return;
  const file = new File(uri);
  if (file.exists) file.delete();
}
export function purgeLocalPhotos(owner: string) {
  const directory = new Directory(Paths.document, "journal", owner);
  if (directory.exists) directory.delete();
}
export async function downloadJournalPhoto(owner: string, photo: Photo, active: () => boolean) {
  const url = photo.full_url || photo.preview_url;
  if (!url || !/^https?:\/\//i.test(url) || !active()) return;
  const directory = new Directory(Paths.document, "journal", owner, "downloads");
  const destination = new File(directory, encodeURIComponent(photo.id) + ".jpg");
  if (!destination.exists) {
    const temporary = new File(Paths.cache, "journal-" + randomUUID() + ".jpg");
    try {
      await File.downloadFileAsync(url, temporary);
      if (!active()) return;
      directory.create({ intermediates: true, idempotent: true });
      temporary.moveSync(destination);
    } finally { if (temporary.exists && temporary.uri !== destination.uri) temporary.delete(); }
  }
  return relativePhotoUri(destination.uri);
}
