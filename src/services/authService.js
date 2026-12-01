import { ROUTES } from '@/lib/constants';
import {
  isSupabaseConfigured,
  setRememberMePreference,
  supabase,
} from '@/lib/supabase';
import { throwServiceError } from '@/utils/errorHandler';
import { sanitizeProfileUpdates } from '@/utils/validation';

function assertSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Authentication service is not configured. Check your environment settings.'
    );
  }
}

export const authService = {
  async signUp({ fullName, email, password }) {
    assertSupabase();
    const cleanEmail = String(email || '').trim();
    const cleanName = String(fullName || '').trim();
    if (!cleanEmail || !password) {
      throw new Error('Email and password are required.');
    }
    setRememberMePreference(true);

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: cleanName,
        },
        emailRedirectTo: `${window.location.origin}${ROUTES.DASHBOARD}`,
      },
    });

    if (error) throwServiceError(error, 'Could not create your account.');

    // Ensure profile exists immediately when session is active (auto-confirm setups).
    if (data.user && data.session) {
      await this.ensureProfile(data.user, cleanName);
    }

    return data;
  },

  async signIn({ email, password, rememberMe = true }) {
    assertSupabase();
    const cleanEmail = String(email || '').trim();
    if (!cleanEmail || !password) {
      throw new Error('Email and password are required.');
    }
    setRememberMePreference(rememberMe);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) throwServiceError(error, 'Sign in failed. Please try again.');

    if (data.user) {
      await this.ensureProfile(data.user);
    }

    return data;
  },

  async signOut() {
    assertSupabase();
    const { error } = await supabase.auth.signOut();
    if (error) throwServiceError(error, 'Could not sign out cleanly.');
  },

  async requestPasswordReset(email) {
    assertSupabase();
    const cleanEmail = String(email || '').trim();
    if (!cleanEmail) {
      throw new Error('Please enter your email address.');
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}${ROUTES.RESET_PASSWORD}`,
    });
    if (error) throwServiceError(error, 'Could not send reset email.');
  },

  async updatePassword(newPassword) {
    assertSupabase();
    if (!newPassword || String(newPassword).length < 8) {
      throw new Error('Password must be at least 8 characters.');
    }
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) throwServiceError(error, 'Could not update your password.');
    return data;
  },

  async ensureProfile(user, fallbackFullName = '') {
    assertSupabase();
    if (!user?.id) return null;

    const { data: existing, error: fetchError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (existing) return existing;

    const fullName =
      fallbackFullName ||
      user.user_metadata?.full_name ||
      user.email?.split('@')[0] ||
      'Student';

    const { data: inserted, error: insertError } = await supabase
      .from('profiles')
      .upsert(
        {
          id: user.id,
          full_name: fullName,
          email: user.email || '',
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (insertError) throw insertError;
    return inserted;
  },

  async fetchProfile(userId) {
    assertSupabase();
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async updateProfile(userId, updates) {
    assertSupabase();
    if (!userId) {
      throw new Error('You must be signed in to update your profile.');
    }
    const sanitized = sanitizeProfileUpdates(updates);
    const payload = {
      ...sanitized,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select()
      .single();

    if (error) throwServiceError(error, 'Could not save profile changes.');
    return data;
  },
};
