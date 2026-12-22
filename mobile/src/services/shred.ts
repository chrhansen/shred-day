import { api } from "../lib/api";
import { offline } from "../lib/offline";
import type { QueryClient } from "@tanstack/react-query";
import type {
  Account,
  Day,
  Photo,
  Resort,
  SeasonStats,
  Session,
  Ski,
  Tag,
  ProviderProof,
} from "../lib/types";
const root = "/api/v1";
export const shred = {
  account: () => api.request<Account>(root + "/account"),
  days: (season: number) =>
    offline.days(season, () => api.request<Day[]>(root + "/days?details=true&season=" + season)),
  day: (id: string) => offline.day(id, (serverId) => api.request<Day>(root + "/days/" + serverId)),
  sharedDay: (id: string) =>
    api.request<Day & { user: { username: string | null } }>(
      root + "/shared_days/" + id,
      { authenticated: false },
    ),
  saveDay: offline.save,
  deleteDay: offline.remove,
  stats: (season: number) =>
    offline.stats(season, () => api.request<SeasonStats>(root + "/stats?season=" + season)),
  resorts: (query: string, signal?: AbortSignal) =>
    offline.resorts(query, () => api.request<Resort[]>(
      root + "/resorts?query=" + encodeURIComponent(query),
      { signal },
    )),
  recentResorts: () => offline.cached("recent-resorts", () => api.request<Resort[]>(root + "/recent_resorts")),
  suggestResort: (name: string, country: string) =>
    api.request<Resort>(root + "/resorts", {
      method: "POST",
      body: { resort: { name, country } },
    }),
  skis: () => offline.cached("skis", () => api.request<Ski[]>(root + "/skis")),
  tags: () => offline.cached("tags", () => api.request<Tag[]>(root + "/tags")),
  createNamed: (kind: "skis" | "tags", name: string) =>
    api.request<Tag>(root + "/" + kind, {
      method: "POST",
      body: { [kind === "skis" ? "ski" : "tag"]: { name } },
    }),
  deleteNamed: (kind: "skis" | "tags", id: string) =>
    api.request<void>(root + "/" + kind + "/" + id, { method: "DELETE" }),
  renameSki: (id: string, name: string) =>
    api.request<Ski>(root + "/skis/" + id, {
      method: "PATCH",
      body: { ski: { name } },
    }),
  updateAccount: (body: unknown) =>
    api.request<Account>(root + "/account", {
      method: "PATCH",
      body: body instanceof FormData ? body : { user: body },
    }),
  shareDay: (id: string) =>
    api.request<Day>(root + "/shared_days", {
      method: "POST",
      body: { shared_day: { day_id: id } },
    }),
  unshareDay: (id: string) =>
    api.request<Day>(root + "/shared_days/" + id, { method: "DELETE" }),
  uploadPhoto: (body: FormData) =>
    api.request<Photo>(root + "/photos", { method: "POST", body }),
  originalPhoto: (id: string) =>
    api.request<{ url: string; content_type: string; byte_size: number }>(
      root + "/photos/" + encodeURIComponent(id) + "/original",
    ),
  deletePhoto: (id: string) =>
    api.request<void>(root + "/photos/" + id, { method: "DELETE" }),
  signIn: (email: string, password: string) =>
    api.request<Session>(root + "/mobile/sessions", {
      method: "POST",
      body: { email, password },
      authenticated: false,
    }),
  signUp: (email: string) =>
    api.request<{ confirmation_required: true; message: string }>(root + "/mobile/users", {
      method: "POST",
      body: { user: { email } },
      authenticated: false,
    }),
  requestEmailConfirmation: (email: string) =>
    api.request<{ message: string }>(root + "/email_confirmation_requests", {
      method: "POST",
      body: { email },
      authenticated: false,
    }),
  providerSignIn: (proof: ProviderProof, link = false) =>
    api.request<Session>(root + "/mobile/provider_sessions", {
      method: "POST",
      body: proof,
      authenticated: link,
      invalidateAuth: false,
    }),
  challenge: () =>
    api.request<{ id: string; nonce: string }>(root + "/mobile/challenges", {
      method: "POST",
      authenticated: false,
    }),
  signOut: () =>
    api.request<void>(root + "/mobile/sessions", { method: "DELETE" }),
  deleteAccount: () =>
    api.request<void>(root + "/mobile/account", {
      method: "DELETE",
      body: { confirmation: "DELETE" },
    }),
};

export async function cacheJournal(client: QueryClient, owner: string, seasons: number[]) {
  const choices = [["skis", shred.skis], ["tags", shred.tags], ["recent-resorts", shred.recentResorts]] as const;
  const offsets = [...new Set([0, ...seasons])];
  const cacheDays = async () => {
    let failure: unknown;
    for (const season of offsets) {
      if (!offline.isActiveOwner(owner) || offline.status().offline) return;
      if (!offline.needsSeasonRefresh(season)) continue;
      try { await client.fetchQuery({ queryKey: ["days", season, owner], queryFn: () => shred.days(season), staleTime: 0 }); }
      catch (error) { failure = error; }
    }
    if (failure) throw failure;
  };
  await Promise.all([
    cacheDays().finally(() => { void offline.cachePhotos(owner)?.catch(() => {}); }),
    ...choices.map(([key, queryFn]) => client.fetchQuery<unknown>({ queryKey: [key, owner], queryFn, staleTime: 60_000 })),
    ...offsets.map((season) => client.fetchQuery({
      queryKey: ["stats", season, owner], queryFn: () => shred.stats(season), staleTime: 60_000,
    })),
  ]);
}
