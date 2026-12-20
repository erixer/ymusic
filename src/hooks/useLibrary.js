import { useCallback, useEffect, useState } from "react";
import { localStore } from "../lib/storage.js";
import {
  addTrackToPlaylist,
  createPlaylistItem,
  deletePlaylistItem,
  enqueueTrack,
  recordRecentlyPlayed,
  removeQueueTrack,
  removeTrackFromPlaylist,
  toggleFavoriteTrack,
  toggleTrackInPlaylist
} from "../services/library.service.js";
import {
  cloudAddFavorite,
  cloudAddPlaylistTrack,
  cloudCreatePlaylist,
  cloudDeletePlaylist,
  cloudRemoveFavorite,
  cloudRemovePlaylistTrack,
  fetchUserCloudLibrary
} from "../services/supabaseLibrary.service.js";
import { auditService } from "../services/audit/audit.service.js";
import { AUDIT_ACTIONS, AUDIT_RESOURCES } from "../services/audit/audit.constants.js";

/**
 * Manages favorites, playlists, queue, and recently played state.
 * Persists locally in LocalStorage and syncs favorites/playlists with Supabase PostgreSQL
 * whenever an authenticated `user` is present.
 * @param {{ id?: string } | null} [user]
 */
export function useLibrary(user = null) {
  const userId = user?.id || null;
  const [favorites, setFavorites] = useState(localStore.getFavorites);
  const [playlists, setPlaylists] = useState(localStore.getPlaylists);
  const [queue, setQueue] = useState(localStore.getQueue);
  const [recentlyPlayed, setRecentlyPlayed] = useState(localStore.getRecentlyPlayed);

  // Hydrate favorites & playlists from Supabase when authenticated
  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    fetchUserCloudLibrary(userId).then((cloud) => {
      if (!active || !cloud) return;
      setFavorites(cloud.favorites);
      setPlaylists(cloud.playlists);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    localStore.setFavorites(favorites);
  }, [favorites]);

  useEffect(() => {
    localStore.setPlaylists(playlists);
  }, [playlists]);

  useEffect(() => {
    localStore.setQueue(queue);
  }, [queue]);

  useEffect(() => {
    localStore.setRecentlyPlayed(recentlyPlayed);
  }, [recentlyPlayed]);

  const toggleFavorite = useCallback(
    (track) => {
      let wasAdded = false;
      setFavorites((old) => {
        const { favorites: next, added } = toggleFavoriteTrack(old, track);
        wasAdded = added;
        if (userId) {
          if (added) cloudAddFavorite(userId, track);
          else cloudRemoveFavorite(userId, track.id);
        }
        auditService.logEvent({
          action: added ? AUDIT_ACTIONS.FAVORITE_ADD : AUDIT_ACTIONS.FAVORITE_REMOVE,
          resourceType: AUDIT_RESOURCES.FAVORITE,
          resourceId: track.id
        });
        return next;
      });
      return wasAdded;
    },
    [userId]
  );

  const createPlaylist = useCallback(
    (name, initialTrack = null) => {
      let created = null;
      setPlaylists((old) => {
        const result = createPlaylistItem(old, name);
        created = result.created;
        if (userId) {
          cloudCreatePlaylist(userId, result.created).then(() => {
            if (initialTrack) {
              cloudAddPlaylistTrack(userId, result.created.id, initialTrack);
            }
          });
        }
        auditService.logEvent({
          action: AUDIT_ACTIONS.PLAYLIST_CREATE,
          resourceType: AUDIT_RESOURCES.PLAYLIST,
          resourceId: result.created.id
        });
        if (initialTrack) {
          auditService.logEvent({
            action: AUDIT_ACTIONS.PLAYLIST_TRACK_ADD,
            resourceType: AUDIT_RESOURCES.PLAYLIST,
            resourceId: result.created.id,
            metadata: { trackId: initialTrack.id }
          });
          return addTrackToPlaylist(result.playlists, result.created.id, initialTrack);
        }
        return result.playlists;
      });
      return created;
    },
    [userId]
  );

  const deletePlaylist = useCallback(
    (playlistId) => {
      setPlaylists((old) => deletePlaylistItem(old, playlistId));
      if (userId) cloudDeletePlaylist(userId, playlistId);
      auditService.logEvent({
        action: AUDIT_ACTIONS.PLAYLIST_DELETE,
        resourceType: AUDIT_RESOURCES.PLAYLIST,
        resourceId: playlistId
      });
    },
    [userId]
  );

  const addToPlaylist = useCallback(
    (playlistId, track) => {
      setPlaylists((old) => addTrackToPlaylist(old, playlistId, track));
      if (userId) cloudAddPlaylistTrack(userId, playlistId, track);
      auditService.logEvent({
        action: AUDIT_ACTIONS.PLAYLIST_TRACK_ADD,
        resourceType: AUDIT_RESOURCES.PLAYLIST,
        resourceId: playlistId,
        metadata: { trackId: track.id }
      });
    },
    [userId]
  );

  const removeFromPlaylist = useCallback(
    (playlistId, trackId) => {
      setPlaylists((old) => removeTrackFromPlaylist(old, playlistId, trackId));
      if (userId) cloudRemovePlaylistTrack(userId, playlistId, trackId);
      auditService.logEvent({
        action: AUDIT_ACTIONS.PLAYLIST_TRACK_REMOVE,
        resourceType: AUDIT_RESOURCES.PLAYLIST,
        resourceId: playlistId,
        metadata: { trackId }
      });
    },
    [userId]
  );

  const togglePlaylistTrack = useCallback(
    (playlistId, track) => {
      let wasAdded = false;
      setPlaylists((old) => {
        const { playlists: next, added } = toggleTrackInPlaylist(old, playlistId, track);
        wasAdded = added;
        if (userId) {
          if (added) cloudAddPlaylistTrack(userId, playlistId, track);
          else cloudRemovePlaylistTrack(userId, playlistId, track.id);
        }
        auditService.logEvent({
          action: added ? AUDIT_ACTIONS.PLAYLIST_TRACK_ADD : AUDIT_ACTIONS.PLAYLIST_TRACK_REMOVE,
          resourceType: AUDIT_RESOURCES.PLAYLIST,
          resourceId: playlistId,
          metadata: { trackId: track.id }
        });
        return next;
      });
      return wasAdded;
    },
    [userId]
  );

  const addQueue = useCallback((track) => {
    setQueue((old) => enqueueTrack(old, track));
    auditService.logEvent({
      action: AUDIT_ACTIONS.QUEUE_MODIFY,
      resourceType: AUDIT_RESOURCES.QUEUE,
      resourceId: track.id,
      metadata: { operation: "enqueue" }
    });
  }, []);

  const removeFromQueue = useCallback((index) => {
    setQueue((old) => removeQueueTrack(old, index));
    auditService.logEvent({
      action: AUDIT_ACTIONS.QUEUE_MODIFY,
      resourceType: AUDIT_RESOURCES.QUEUE,
      metadata: { operation: "remove", index }
    });
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
    auditService.logEvent({
      action: AUDIT_ACTIONS.QUEUE_MODIFY,
      resourceType: AUDIT_RESOURCES.QUEUE,
      metadata: { operation: "clear" }
    });
  }, []);

  const addRecentlyPlayed = useCallback((track) => {
    setRecentlyPlayed((old) => recordRecentlyPlayed(old, track));
  }, []);

  return {
    favorites,
    playlists,
    queue,
    recentlyPlayed,
    setQueue,
    toggleFavorite,
    createPlaylist,
    deletePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    togglePlaylistTrack,
    addQueue,
    removeFromQueue,
    clearQueue,
    addRecentlyPlayed
  };
}
