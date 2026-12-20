import { supabase, hasSupabase } from "../lib/supabase.js";
import { authCredentialsSchema, passwordResetSchema } from "../schemas/music.schema.js";
import { auditService } from "./audit/audit.service.js";
import { AUDIT_ACTIONS, AUDIT_RESOURCES, AUDIT_STATUS } from "./audit/audit.constants.js";

/**
 * Signs in with email and password via Supabase Auth and records audit events.
 * Never logs passwords or tokens.
 * @param {{ email: string, password: string }} input
 */
export async function signInWithPassword(input) {
  const parsed = authCredentialsSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid credentials" };
  }
  if (!hasSupabase || !supabase) {
    return {
      error: "Supabase belum dikonfigurasi. Playlist dan favorite tetap tersimpan di perangkat ini."
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    auditService.logEvent({
      action: AUDIT_ACTIONS.AUTH_LOGIN_FAILURE,
      resourceType: AUDIT_RESOURCES.AUTH,
      status: AUDIT_STATUS.FAILURE,
      metadata: { reason: error.message }
    });
    return { error: error.message };
  }

  auditService.logEvent({
    action: AUDIT_ACTIONS.AUTH_LOGIN_SUCCESS,
    resourceType: AUDIT_RESOURCES.AUTH,
    resourceId: data.user?.id || null,
    status: AUDIT_STATUS.SUCCESS
  });
  return { user: data.user, message: "Berhasil masuk." };
}

/**
 * Registers a new user via Supabase Auth and records audit events.
 * @param {{ email: string, password: string }} input
 */
export async function signUpWithPassword(input) {
  const parsed = authCredentialsSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid registration details" };
  }
  if (!hasSupabase || !supabase) {
    return {
      error: "Supabase belum dikonfigurasi. Playlist dan favorite tetap tersimpan di perangkat ini."
    };
  }

  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: {
      emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined
    }
  });
  if (error) {
    auditService.logEvent({
      action: AUDIT_ACTIONS.AUTH_REGISTER,
      resourceType: AUDIT_RESOURCES.AUTH,
      status: AUDIT_STATUS.FAILURE,
      metadata: { reason: error.message }
    });
    return { error: error.message };
  }

  auditService.logEvent({
    action: AUDIT_ACTIONS.AUTH_REGISTER,
    resourceType: AUDIT_RESOURCES.AUTH,
    resourceId: data.user?.id || null,
    status: AUDIT_STATUS.SUCCESS
  });
  return {
    user: data.user,
    requiresVerification: !data.session,
    message: "Akun berhasil dibuat. Cek kotak masuk email Anda untuk verifikasi sebelum masuk."
  };
}

/**
 * Initiates Google OAuth sign-in via Supabase Auth.
 */
export async function signInWithGoogle() {
  if (!hasSupabase || !supabase) {
    return { error: "Supabase belum dikonfigurasi." };
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: typeof window !== "undefined" ? window.location.origin : undefined
    }
  });

  if (error) {
    auditService.logEvent({
      action: AUDIT_ACTIONS.AUTH_LOGIN_FAILURE,
      resourceType: AUDIT_RESOURCES.AUTH,
      status: AUDIT_STATUS.FAILURE,
      metadata: { provider: "google", reason: error.message }
    });
    return { error: error.message };
  }

  return { message: "Mengalihkan ke Google..." };
}

/**
 * Exchanges a Google Identity Services (GIS) ID token with Supabase Auth.
 * Displays the app name configured in Google Cloud Branding (e.g., YMusic)
 * instead of the Supabase project domain.
 * @param {string} idToken
 * @param {string} [nonce]
 */
export async function signInWithGoogleIdToken(idToken, nonce) {
  if (!hasSupabase || !supabase) {
    return { error: "Supabase belum dikonfigurasi." };
  }
  if (!idToken || typeof idToken !== "string") {
    return { error: "Token login Google tidak valid." };
  }

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: idToken,
    nonce
  });

  if (error) {
    auditService.logEvent({
      action: AUDIT_ACTIONS.AUTH_LOGIN_FAILURE,
      resourceType: AUDIT_RESOURCES.AUTH,
      status: AUDIT_STATUS.FAILURE,
      metadata: { provider: "google_gis", reason: error.message }
    });
    return { error: error.message };
  }

  auditService.logEvent({
    action: AUDIT_ACTIONS.AUTH_LOGIN_SUCCESS,
    resourceType: AUDIT_RESOURCES.AUTH,
    resourceId: data.user?.id || null,
    status: AUDIT_STATUS.SUCCESS,
    metadata: { provider: "google_gis" }
  });
  return { user: data.user, message: "Berhasil masuk dengan Google." };
}

/**
 * Resends the email verification link for a newly registered email address.
 * @param {string} email
 */
export async function resendVerificationEmail(email) {
  const parsed = passwordResetSchema.safeParse({ email });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Masukkan alamat email yang valid." };
  }
  if (!hasSupabase || !supabase) {
    return { error: "Supabase belum dikonfigurasi." };
  }

  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: {
      emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined
    }
  });

  if (error) return { error: error.message };
  return { message: "Email verifikasi telah dikirim ulang. Cek inbox atau folder spam Anda." };
}

/**
 * Fetches the authenticated user's profile row from `public.user_profiles`.
 * @param {string} userId
 */
export async function fetchUserProfile(userId) {
  if (!hasSupabase || !supabase || !userId) return null;
  const { data, error } = await supabase
    .from("user_profiles")
    .select("id, email, full_name, avatar_url, auth_provider, email_verified, favorite_genres")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) return null;
  return data;
}

/**
 * Updates the authenticated user's display name, avatar URL (HTTPS only), and preferred genres.
 * Protected by Supabase RLS (`(select auth.uid()) = id`).
 * @param {string} userId
 * @param {{ fullName: string, avatarUrl?: string, favoriteGenres?: string[] }} input
 */
export async function updateUserProfile(userId, { fullName, avatarUrl = "", favoriteGenres = [] }) {
  const cleanName = String(fullName || "").trim();
  if (cleanName.length < 1 || cleanName.length > 80) {
    return { error: "Nama tampilan harus antara 1 hingga 80 karakter." };
  }
  const cleanAvatar = String(avatarUrl || "").trim();
  if (cleanAvatar && !cleanAvatar.startsWith("https://")) {
    return { error: "Avatar URL harus diawali dengan https://" };
  }
  const cleanGenres = Array.isArray(favoriteGenres)
    ? favoriteGenres.map((g) => String(g).trim()).filter(Boolean).slice(0, 10)
    : [];

  if (!hasSupabase || !supabase || !userId) {
    return { error: "Supabase belum dikonfigurasi." };
  }

  const { data, error } = await supabase
    .from("user_profiles")
    .update({
      full_name: cleanName,
      avatar_url: cleanAvatar || null,
      favorite_genres: cleanGenres,
      updated_at: new Date().toISOString()
    })
    .eq("id", userId)
    .select("id, email, full_name, avatar_url, auth_provider, email_verified, favorite_genres")
    .single();

  if (error) {
    return { error: error.message };
  }
  return { profile: data, message: "Profil dan preferensi genre berhasil diperbarui." };
}

/**
 * Initiates Supabase password reset email flow and records an audit event.
 * @param {{ email: string }} input
 */
export async function requestPasswordReset(input) {
  const parsed = passwordResetSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Please enter a valid email address." };
  }
  if (!hasSupabase || !supabase) {
    return { error: "Supabase belum dikonfigurasi." };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: typeof window !== "undefined" ? window.location.origin : undefined
  });

  auditService.logEvent({
    action: AUDIT_ACTIONS.AUTH_PASSWORD_RESET_REQUEST,
    resourceType: AUDIT_RESOURCES.AUTH,
    status: error ? AUDIT_STATUS.FAILURE : AUDIT_STATUS.SUCCESS
  });

  if (error) return { error: error.message };
  return { message: "Jika email terdaftar, tautan reset kata sandi telah dikirim." };
}

/**
 * Updates the signed-in user's password (used after clicking a Supabase PASSWORD_RECOVERY email link).
 * @param {string} newPassword
 */
export async function updateUserPassword(newPassword) {
  if (typeof newPassword !== "string" || newPassword.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  if (!hasSupabase || !supabase) {
    return { error: "Supabase belum dikonfigurasi." };
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { error: error.message };
  }
  return { message: "Kata sandi berhasil diperbarui." };
}

/**
 * Signs out the current user and logs an audit event.
 */
export async function signOutUser() {
  if (hasSupabase && supabase) {
    await supabase.auth.signOut();
  }
  auditService.logEvent({
    action: AUDIT_ACTIONS.AUTH_LOGOUT,
    resourceType: AUDIT_RESOURCES.SESSION,
    status: AUDIT_STATUS.SUCCESS
  });
}
