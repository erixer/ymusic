import { useCallback, useEffect, useState } from "react";
import {
  fetchRecommendedTracks,
  fetchTrendingTracks,
  searchCatalog
} from "../services/music.service.js";
import { getAlbums, getPersonalizedRecommendations } from "../lib/api.js";
import { auditService } from "../services/audit/audit.service.js";
import { AUDIT_ACTIONS, AUDIT_RESOURCES, AUDIT_STATUS } from "../services/audit/audit.constants.js";
import { MIN_SEARCH_QUERY_LENGTH } from "../constants/app.constants.js";

/**
 * Manages music discovery feeds (trending, personalized/default recommendations, albums, search results).
 * @param {{ accessToken?: string | null, genreSignature?: string }} [options]
 */
export function useMusicDiscovery({ accessToken = null, genreSignature = "" } = {}) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [trending, setTrending] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationBasis, setRecommendationBasis] = useState(null);
  const [albums, setAlbums] = useState([]);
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

    getAlbums()
      .then((d) => {
        if (active) setAlbums(d.items || []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const refreshRecommendations = useCallback(async () => {
    if (accessToken) {
      try {
        const personalized = await getPersonalizedRecommendations(accessToken);
        if (personalized?.items?.length) {
          setRecommendations(personalized.items);
          setRecommendationBasis(personalized.basis || null);
          return;
        }
      } catch {
        // Fallback to default recommendations below
      }
    }
    try {
      const d = await fetchRecommendedTracks();
      setRecommendations(d.items || []);
      setRecommendationBasis(null);
    } catch {
      // ignore transient error
    }
  }, [accessToken]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (accessToken) {
        try {
          const personalized = await getPersonalizedRecommendations(accessToken);
          if (active && personalized?.items?.length) {
            setRecommendations(personalized.items);
            setRecommendationBasis(personalized.basis || null);
            return;
          }
        } catch {
          // fallback
        }
      }
      try {
        const d = await fetchRecommendedTracks();
        if (active) {
          setRecommendations(d.items || []);
          setRecommendationBasis(null);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [accessToken, genreSignature]);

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
    recommendationBasis,
    refreshRecommendations,
    albums,
    loading,
    error,
    setError,
    executeSearch
  };
}
