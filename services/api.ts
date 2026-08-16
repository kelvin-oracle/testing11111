import { supabase } from '../supabaseClient';
import { Profile, Assignment, Resource, UserNotification } from '../types';

export const api = {
  // Profiles
  getProfile: async (userId: string) => {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (error) throw error;
    return data as Profile;
  },
  
  // Assignments
  getAssignments: async () => {
    const { data, error } = await supabase.from('coursework').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data as Assignment[];
  },
  
  // Resources
  getResources: async () => {
    const { data, error } = await supabase.from('resources').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data as Resource[];
  },
  
  // Notifications
  getNotifications: async (userId: string) => {
    const { data, error } = await supabase.from('user_notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false });
    if (error) throw error;
    return data as UserNotification[];
  },
  
  // Admin Users
  getUsersPaginated: async (page: number, pageSize: number) => {
    const from = page * pageSize;
    const to = from + pageSize - 1;
    const { data, error, count } = await supabase
      .from('profiles')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);
    if (error) throw error;
    return { data, count };
  }
};
