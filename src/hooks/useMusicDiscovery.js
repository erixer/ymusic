import { useCallback, useEffect, useState } from "react";
import {
  fetchRecommendedTracks,
  fetchTrendingTracks,
  searchCatalog
} from "../services/music.service.js";
import { auditService } from "../services/audit/audit.service.js";
import { AUDIT_ACTIONS, AUDIT_RESOURCES, AUDIT_STATUS } from "../services/audit/audit.constants.js";
import { MIN_SEARCH_QUERY_LENGTH } from "../constants/app.constants.js";

/**
 * Manages music discovery feeds (trending, recommendations, search results).
 */
export function useMusicDiscovery() {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [trending, setTrending] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchTrendingTracks()
      .then((d) => {
        if (active) setTrending(d.items || []);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });

    fetchRecommendedTracks()
      .then((d) => {
        if (active) setRecommendations(d.items || []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const executeSearch = useCallback(async (rawQuery) => {
    const trimmed = String(rawQuery || "").trim();
    if (trimmed.length < MIN_SEARCH_QUERY_LENGTH) return false;

    setLoading(true);
    setError("");
    try {
      const data = await searchCatalog(trimmed);
      setItems(data.items || []);
      return true;
    } catch (e) {
      setError(e.message);
      setItems([]);
      auditService.logEvent({
        action: AUDIT_ACTIONS.MUSIC_SEARCH,
        resourceType: AUDIT_RESOURCES.MUSIC_CATALOG,
        status: AUDIT_STATUS.ERROR,
        metadata: { queryLength: trimmed.length }
      });
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    query,
    setQuery,
    items,
    setItems,
    trending,
    recommendations,
    loading,
    error,
    setError,
    executeSearch
  };
}
