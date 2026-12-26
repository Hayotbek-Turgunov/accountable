import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { SearchAnswer, SearchResults } from "./types";

const TYPING_PAUSE_MS = 200;

/** The text, as it was when typing last stopped for 200ms. */
function useSettledText(text: string): string {
  const [settled, setSettled] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

/**
 * Searches 200ms after typing stops, and not at all for an empty box. Each search text is its own query,
 * so a slow answer to an earlier text can't replace the answer to the latest one.
 */
export function useGlobalSearch(text: string): { answer: SearchAnswer | undefined; failed: boolean } {
  const settled = useSettledText(text.trim());
  const search = useQuery({
    queryKey: ["search", settled],
    queryFn: async (): Promise<SearchAnswer> => ({
      query: settled,
      results: await api.get<SearchResults>(`/search?q=${encodeURIComponent(settled)}`),
    }),
    enabled: settled !== "",
    retry: false,
    // Keep the last answer on screen until the next one arrives, so the dropdown doesn't blink while typing.
    placeholderData: keepPreviousData,
  });
  return { answer: search.data, failed: search.isError };
}
