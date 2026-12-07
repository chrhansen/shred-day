import { useEffect, useRef, useState } from "react";
import { Linking } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { stagePhoto, discardLocalPhoto } from "../lib/offline-photos";
import { useAuth } from "../contexts/auth";
import type { Photo } from "../lib/types";

export type EditorPhoto = {
  key: string; id?: string; uri: string | null; fullUri?: string | null; filename?: string | null;
  asset?: ImagePicker.ImagePickerAsset; status: "ready" | "staging" | "failed";
};
export class PhotoAccessError extends Error {
  constructor(public source: "camera" | "photos") {
    super(`${source === "camera" ? "Camera" : "Photo"} access is disabled. Enable it in iPhone Settings to add a photo.`);
  }
}
const existing = (photo: Photo): EditorPhoto => ({ key: photo.id, id: photo.id,
  filename: photo.filename, uri: photo.preview_url || photo.full_url, fullUri: photo.full_url, status: "ready" });

export function useDayPhotos(initial: Photo[] = []) {
  const { user } = useAuth();
  const [photos, setPhotos] = useState(() => initial.map(existing));
  const items = useRef(photos);
  const copies = useRef(new Map<string, Promise<void>>());
  const created = useRef(new Map<string, string | null>());
  const alive = useRef(true);
  const committed = useRef(false);
  const picker = useRef<Promise<void> | null>(null);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const update = (next: EditorPhoto[]) => { items.current = next; if (alive.current) setPhotos(next); };
  useEffect(() => {
    const staged = created.current;
    alive.current = true;
    return () => { alive.current = false; if (!committed.current) staged.forEach(uri => discardLocalPhoto(uri)); };
  }, []);
  const stage = (item: EditorPhoto) => {
    if (!item.asset || !user) return Promise.resolve();
    const inProgress = copies.current.get(item.key);
    if (inProgress) return inProgress;
    update(items.current.map(p => p.key === item.key ? { ...p, status: "staging" } : p));
    const operation = stagePhoto(item.asset, user.id).then(photo => {
      if (!alive.current || !items.current.some(p => p.key === item.key)) {
        discardLocalPhoto(photo.full_url); return;
      }
      created.current.set(photo.id, photo.full_url);
      update(items.current.map(p => p.key === item.key ? { ...existing(photo), key: item.key } : p));
    }).catch(() => update(items.current.map(p => p.key === item.key ? { ...p, status: "failed" } : p)))
      .finally(() => copies.current.delete(item.key));
    copies.current.set(item.key, operation);
    return operation;
  };
  const select = async (camera: boolean) => {
    setPicking(true); setError(null);
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new PhotoAccessError("camera");
      const result = camera ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, quality: 1,
          preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current });
      if (result.canceled || !alive.current) return;
      const selected: EditorPhoto[] = result.assets.map((asset, i) => ({
        key: Date.now() + ":" + i + ":" + asset.uri, uri: asset.uri, asset, status: "staging" }));
      update([...items.current, ...selected]);
      await Promise.all(selected.map(stage));
    } catch (cause) { if (alive.current) setError(cause); }
    finally { if (alive.current) setPicking(false); }
  };
  const pick = (camera: boolean) => {
    if (picker.current) return Promise.resolve();
    return picker.current = select(camera).finally(() => { picker.current = null; });
  };
  const remove = (photo: EditorPhoto) => {
    update(items.current.filter(p => p.key !== photo.key));
    if (photo.id && created.current.has(photo.id)) {
      discardLocalPhoto(created.current.get(photo.id) || null); created.current.delete(photo.id);
    }
  };
  const attachmentsForSave = async () => {
    await picker.current;
    await Promise.all(copies.current.values());
    return { failed: items.current.some(p => !p.id), photos: items.current.flatMap(p => p.id
      ? [{ id: p.id, filename: p.filename || null, preview_url: p.uri, full_url: p.fullUri || p.uri }] : []) };
  };
  return { photos, error, picking, pick, remove, retry: stage, attachmentsForSave,
    load: (next: Photo[]) => update(next.map(existing)), commit: () => { committed.current = true; },
    openSettings: () => Linking.openSettings() };
}
