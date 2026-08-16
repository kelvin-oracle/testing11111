import { supabase } from '../supabaseClient';
import { CourseUnit } from '../types';

export const getActiveSemesterId = async (): Promise<string | null> => {
  const { data } = await supabase.from('semesters').select('id').eq('status', 'ACTIVE').limit(1).maybeSingle();
  return data?.id || null;
};

export const getActiveCourseUnits = async (): Promise<CourseUnit[]> => {
  const semId = await getActiveSemesterId();
  let query = supabase.from('course_modules').select('*').order('course_code');
  
  if (semId) {
    query = query.eq('semester_id', semId);
  } else {
    query = query.eq('is_archived', false);
  }
  
  const { data } = await query;
  return data || [];
};
