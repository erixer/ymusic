import { useCallback, useEffect, useState } from "react";
import { localStore } from "../lib/storage.js";
import {
  addTrackToPlaylist,
  createPlaylistItem,
  deletePlaylistItem,
  enqueueTrack,
  removeQueueTrack,
  removeTrackFromPlaylist,
  toggleFavoriteTrack
} from "../services/library.service.js";
import { auditService } from "../services/audit/audit.service.js";
import { AUDIT_ACTIONS, AUDIT_RESOURCES } from "../services/audit/audit.constants.js";

/**
 * Manages favorites, playlists, and queue state with LocalStorage persistence and audit logging.
 */
export function useLibrary() {
  const [favorites, setFavorites] = useState(localStore.getFavorites);
  const [playlists, setPlaylists] = useState(localStore.getPlaylists);
  const [queue, setQueue] = useState(localStore.getQueue);

  useEffect(() => {
    localStore.setFavorites(favorites);
  }, [favorites]);

  useEffect(() => {
    localStore.setPlaylists(playlists);
  }, [playlists]);

  useEffect(() => {
    localStore.setQueue(queue);
  }, [queue]);

  const toggleFavorite = useCallback((track) => {
    setFavorites((old) => {
      const { favorites: next, added } = toggleFavoriteTrack(old, track);
      auditService.logEvent({
        action: added ? AUDIT_ACTIONS.FAVORITE_ADD : AUDIT_ACTIONS.FAVORITE_REMOVE,
        resourceType: AUDIT_RESOURCES.FAVORITE,
        resourceId: track.id
      });
      return next;
    });
  }, []);

  const createPlaylist = useCallback((name) => {
    let created = null;
    setPlaylists((old) => {
      const result = createPlaylistItem(old, name);
      created = result.created;
      auditService.logEvent({
        action: AUDIT_ACTIONS.PLAYLIST_CREATE,
        resourceType: AUDIT_RESOURCES.PLAYLIST,
        resourceId: result.created.id
      });
      return result.playlists;
    });
    return created;
  }, []);

  const deletePlaylist = useCallback((playlistId) => {
    setPlaylists((old) => deletePlaylistItem(old, playlistId));
    auditService.logEvent({
      action: AUDIT_ACTIONS.PLAYLIST_DELETE,
      resourceType: AUDIT_RESOURCES.PLAYLIST,
      resourceId: playlistId
    });
  }, []);

  const addToPlaylist = useCallback((playlistId, track) => {
    setPlaylists((old) => addTrackToPlaylist(old, playlistId, track));
    auditService.logEvent({
      action: AUDIT_ACTIONS.PLAYLIST_TRACK_ADD,
      resourceType: AUDIT_RESOURCES.PLAYLIST,
      resourceId: playlistId,
      metadata: { trackId: track.id }
    });
  }, []);

  const removeFromPlaylist = useCallback((playlistId, trackId) => {
    setPlaylists((old) => removeTrackFromPlaylist(old, playlistId, trackId));
    auditService.logEvent({
      action: AUDIT_ACTIONS.PLAYLIST_TRACK_REMOVE,
      resourceType: AUDIT_RESOURCES.PLAYLIST,
      resourceId: playlistId,
      metadata: { trackId }
    });
  }, []);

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

  return {
    favorites,
    playlists,
    queue,
    setQueue,
    toggleFavorite,
    createPlaylist,
    deletePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    addQueue,
    removeFromQueue,
    clearQueue
  };
}
