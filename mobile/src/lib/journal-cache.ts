import type { QueryClient } from "@tanstack/react-query";
import { notifyManager } from "@tanstack/react-query";
import type { OfflineStore } from "./offline-store";
import type { Account, Day, DayEntry } from "./types";
import { dateString } from "./dates";
import { seasonForDate } from "./day-form";
import { seasonDateRange } from "./seasons";
import { resolvePhotoUri } from "./offline-photos";

export function rangeFor(season: number, account?: Account) {
  const range = seasonDateRange(season, account?.season_start_day || "09-01");
  return { start: dateString(range.start), end: dateString(range.end) };
}
export const entry = (day: Day): DayEntry => ({ ...day, resort_name: day.resort.name,
  ski_names: day.skis.map(ski => ski.name), tag_names: day.tags.map(tag => tag.name) });

export async function publishJournal(store: OfflineStore, owner: string, client: QueryClient, active: () => boolean):
  Promise<{ account?: Account; pending: number; failed: number } | undefined> {
  const revision = await store.revision(owner);
  const [account, previousStart, rows, images, markers, changes] = await Promise.all([
    store.get<Account>(owner, "account"), store.get<string>(owner, "account-season"), store.values<Day>(owner, "day:"),
    store.values<string>(owner, "image:"), store.values<boolean>(owner, "season:"), store.changes(owner),
  ]);
  if (!active()) return;
  const localImages = new Map(images.map(row => [row.key.slice(6), resolvePhotoUri(row.value)]));
  const deleted = new Set(changes.filter(c => c.kind === "delete" && !c.error).map(c => c.localId));
  const cutoff = account?.season_start_day || "09-01";
  const lists = new Map<number, Day[]>();
  const updates: { key: (string | number)[]; value: Day | DayEntry[] }[] = [];
  for (const { key, value } of rows) {
    const localId = key.slice(4);
    const day = { ...value, photos: value.photos.map(photo => {
      const file = localImages.get(photo.id);
      return { ...photo, preview_url: file || (photo.preview_url && resolvePhotoUri(photo.preview_url)),
        full_url: file || (photo.full_url && resolvePhotoUri(photo.full_url)) };
    }) };
    updates.push({ key: ["day", localId, owner], value: day });
    if (day.id !== localId) updates.push({ key: ["day", day.id, owner], value: day });
    if (deleted.has(localId)) continue;
    const season = seasonForDate(day.date, cutoff);
    if (!lists.has(season)) lists.set(season, []);
    lists.get(season)!.push(day);
  }
  const shift = previousStart ? Number(previousStart.slice(0, 4)) - Number(rangeFor(0, account).start.slice(0, 4)) : 0;
  const seasons = new Set([...(account?.available_seasons || []).map(s => s + shift), ...lists.keys()]);
  for (const marker of markers) {
    const start = marker.key.split(":")[1];
    const season = seasonForDate(start, cutoff);
    if (start.slice(5) === cutoff && !lists.has(season)) lists.set(season, []);
  }
  for (const query of client.getQueryCache().findAll({ queryKey: ["days"] })) {
    const [, season, user] = query.queryKey;
    if (user === owner && typeof season === "number" && !lists.has(season) && query.state.data !== undefined) lists.set(season, []);
  }
  for (const [season, days] of lists) {
    days.sort((a, b) => a.date.localeCompare(b.date) || (a.created_at || "").localeCompare(b.created_at || "") || a.id.localeCompare(b.id));
    updates.push({ key: ["days", season, owner], value: days.map((d, i) => entry({ ...d, day_number: i + 1 })).reverse() });
  }
  if (await store.revision(owner) !== revision) return active() ? publishJournal(store, owner, client, active) : undefined;
  if (!active()) return;
  notifyManager.batch(() => { for (const u of updates) client.setQueryData(u.key, u.value); });
  return { account: account && { ...account, available_seasons: [...seasons].sort((a, b) => b - a) },
    pending: changes.length, failed: new Set(changes.filter(c => c.error).map(c => c.localId)).size };
}
