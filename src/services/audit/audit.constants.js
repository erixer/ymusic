export const AUDIT_ACTIONS = Object.freeze({
  // Authentication
  AUTH_LOGIN_SUCCESS: "auth.login_success",
  AUTH_LOGIN_FAILURE: "auth.login_failure",
  AUTH_LOGOUT: "auth.logout",
  AUTH_REGISTER: "auth.register",
  AUTH_PASSWORD_RESET_REQUEST: "auth.password_reset_request",
  AUTH_SESSION_EXPIRED: "auth.session_expired",

  // User activities
  MUSIC_SEARCH: "music.search",
  PLAYLIST_CREATE: "playlist.create",
  PLAYLIST_DELETE: "playlist.delete",
  PLAYLIST_TRACK_ADD: "playlist.track_add",
  PLAYLIST_TRACK_REMOVE: "playlist.track_remove",
  FAVORITE_ADD: "favorite.add",
  FAVORITE_REMOVE: "favorite.remove",
  QUEUE_MODIFY: "queue.modify",

  // System activities
  SYSTEM_EXCEPTION: "system.exception"
});

export const AUDIT_RESOURCES = Object.freeze({
  AUTH: "auth",
  SESSION: "session",
  MUSIC_CATALOG: "youtube_catalog",
  PLAYLIST: "playlist",
  FAVORITE: "favorite",
  QUEUE: "queue",
  APPLICATION: "application"
});

export const AUDIT_STATUS = Object.freeze({
  SUCCESS: "success",
  FAILURE: "failure",
  ERROR: "error"
});
