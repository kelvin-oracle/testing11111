import { create } from 'zustand';
import { Profile } from '../types';
import { api } from './api';
import { supabase } from '../supabaseClient';

interface AppState {
  profile: Profile | null;
  loadingProfile: boolean;
  fetchProfile: () => Promise<void>;
  clearProfile: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  profile: null,
  loadingProfile: false,
  fetchProfile: async () => {
    set({ loadingProfile: true });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const profile = await api.getProfile(user.id);
        set({ profile });
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      set({ loadingProfile: false });
    }
  },
  clearProfile: () => set({ profile: null }),
}));
