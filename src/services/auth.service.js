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
  return { user: data.user, message: "Cek email untuk konfirmasi akun." };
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
