import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DealDetail,
  Impact,
  Organization,
  OrganizationDetail,
  Stage,
} from "./types";

export type Kind = "organizations" | "contacts" | "deals";

const withQuery = (path: string, q?: string) => (q ? `${path}?q=${encodeURIComponent(q)}` : path);

export function useOrganizations(q = "") {
  return useQuery({
    queryKey: ["organizations", "list", q],
    queryFn: () => api.get<Organization[]>(withQuery("/organizations", q)),
    placeholderData: keepPreviousData,
  });
}

export function useContacts(q = "") {
  return useQuery({
    queryKey: ["contacts", "list", q],
    queryFn: () => api.get<Contact[]>(withQuery("/contacts", q)),
    placeholderData: keepPreviousData,
  });
}

export function useDeals(q = "") {
  return useQuery({
    queryKey: ["deals", "list", q],
    queryFn: () => api.get<Deal[]>(withQuery("/deals", q)),
    placeholderData: keepPreviousData,
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: ["organizations", "detail", id],
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
    retry: false,
  });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: ["contacts", "detail", id],
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
    retry: false,
  });
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: ["deals", "detail", id],
    queryFn: () => api.get<DealDetail>(`/deals/${id}`),
    retry: false,
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<Dashboard>("/dashboard"),
    // Fresh figures every time the dashboard is shown (spec 6.6).
    refetchOnMount: "always",
    staleTime: 0,
  });
}

export function useImpact(kind: Kind, id: number | null) {
  return useQuery({
    queryKey: ["impact", kind, id],
    queryFn: () => api.get<Impact>(`/${kind}/${id}/delete-impact`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

// Delete-impact counts are only fetched for an open dialog, so a refresh leaves them alone.
const notImpact = { predicate: (query: { queryKey: readonly unknown[] }) => query.queryKey[0] !== "impact" };

type Filter = { predicate: (query: { queryKey: readonly unknown[] }) => boolean };

/**
 * Invalidating joins a first fetch that's still in flight instead of restarting it, and that
 * fetch was sent before the change, so it would bring back old data. Cancel those first.
 */
async function refresh(client: ReturnType<typeof useQueryClient>, filter: Filter) {
  await client.cancelQueries(filter);
  return client.invalidateQueries(filter);
}

/** After any change, everything shown may be out of date: counts, timelines, the dashboard. */
export function useRefreshAll() {
  const client = useQueryClient();
  return () => refresh(client, notImpact);
}

export function useSave<T>(kind: Kind) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: Record<string, unknown> }) =>
      id ? api.patch<T>(`/${kind}/${id}`, body) : api.post<T>(`/${kind}`, body),
    onSuccess: refresh,
  });
}

export function useDelete(kind: Kind) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/${kind}/${id}`),
    onSuccess: (_data, id) => {
      // Refresh everything except the deleted record itself, which would now be a 404.
      // Its own queries stop being used once its page or dialog closes, and are garbage collected.
      return refresh(client, {
        predicate: (query) => notImpact.predicate(query) && !(query.queryKey[0] === kind && query.queryKey[2] === id),
      });
    },
  });
}

export function useSaveActivity() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: Record<string, unknown> }) =>
      id ? api.patch<Activity>(`/activities/${id}`, body) : api.post<Activity>("/activities", body),
    onSuccess: refresh,
  });
}

export function useDeleteActivity() {
  const refresh = useRefreshAll();
  return useMutation({ mutationFn: (id: number) => api.delete(`/activities/${id}`), onSuccess: refresh });
}

export function useMoveDeal() {
  return useMutation({
    mutationFn: ({ id, stage, index }: { id: number; stage: Stage; index: number }) =>
      api.post<Deal>(`/deals/${id}/move`, { stage, index }),
  });
}
