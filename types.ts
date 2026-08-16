
export type UserRole = 'ADMIN' | 'STUDENT';
export type AITier = 'FREE' | 'BASIC' | 'PREMIUM';

export interface Profile {
  id: string;
  email: string;
  username: string;
  full_name: string;
  student_number: string;
  reg_number: string;
  phone_number: string;
  role: UserRole;
  profile_picture?: string;
  is_retaker: boolean;
  student_email?: string;
  retake_courses: string[];
  registered_semesters?: string[];
  group_id?: string;
  // Theme & Customization
  theme_color?: string;
  is_dark_mode?: boolean;
  // Access control properties
  is_locked?: boolean;
  lock_reason?: string;
  accepted_policy_version?: number;
  // Notification Management
  push_token?: string;
  // Administrative Telemetry
  login_count?: number;
  ai_chats_count?: number;
  ai_tokens_used?: number;
  resource_views_count?: number;
  resource_downloads_count?: number;
  ai_learning_hub_launches?: number;
  data_downloaded_kb?: number;
  emails_triggered_count?: number;
  update_required_fields?: string[] | null;
  // AI Module
  ai_tier?: AITier;
  ai_access_status?: 'NONE' | 'PENDING' | 'REJECTED';
}

export interface AppRelease {
  id: string;
  version: string;
  build_number: number;
  file_url: string;
  platform: 'ANDROID' | 'WINDOWS';
  release_notes: string;
  mandatory: boolean;
  created_at: string;
  download_count: number;
}

export interface Appeal {
  id: string;
  email: string;
  user_id?: string;
  appeal_text: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  admin_notes?: string;
  created_at: string;
  profiles?: Profile; // Joined data
}

export interface Semester {
  id: string;
  name: string;
  year: string;
  start_date: string;
  end_date: string;
  status: string;
  created_at: string;
}

export interface CourseUnit {
  id: string;
  course_name: string;
  course_code: string;
  gem_link?: string;
  semester_id?: string;
  is_archived?: boolean;
  bytes?: number;
}

export interface Assignment {
  attachments?: { name: string; url: string }[];
  id: string;
  title: string;
  description: string;
  module_id: string;
  collection_id?: string;
  deadline: string;
  is_group_assignment: boolean;
  submission_mode: 'online' | 'whatsapp' | 'email' | 'offline';
  external_contact?: string;
  lecturer_name?: string;
  group_constraints?: string;
  task_files: { name: string; url: string }[];
  is_closed?: boolean;
  created_at?: string;
  allowed_file_types?: string[];
  is_unique_per_group?: boolean;
  per_group_data?: Record<string, { question: string; files: { name: string; url: string }[] }>;
  deliverables_config?: { asset_title: string; naming_convention: string; extension: string }[];
  linked_resource_ids?: string[];
  semester_id?: string;
  is_archived?: boolean;
  bytes?: number;
}

export interface GeneralNotification {
  id: string;
  title: string;
  body: string;
  type: 'ASSIGNMENT' | 'RESOURCE' | 'GROUP' | 'ADMIN';
  link?: string;
  created_at: string;
  expires_at?: string;
  dismissed_at?: string;
}

export interface UserNotification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: 'MEETING' | 'REMINDER' | 'FEEDBACK' | 'SYSTEM' | 'ASSIGNMENT' | 'ADMIN' | 'RESOURCE' | 'GROUP';
  link?: string;
  is_read: boolean;
  is_broadcast?: boolean;
  created_at: string;
  expires_at?: string;
  dismissed_at?: string;
}

export interface Group {
  id: string;
  name: string;
  group_set_name: string;
  leader_id?: string;
  course_unit_id?: string;
  lecturer_name?: string;
  collection_id?: string;
}

export interface GroupTask {
  id: string;
  group_id: string;
  assigned_to: string;
  title: string;
  description: string;
  is_completed: boolean;
  created_at: string;
}

export interface GroupMeeting {
  id: string;
  group_id: string;
  title: string;
  description: string;
  scheduled_at: string;
  meeting_type: 'PHYSICAL' | 'ONLINE';
  location_link?: string;
  location_place?: string;
  meeting_files: { name: string; url: string }[];
  created_at: string;
  created_by: string;
}

export interface Submission {
  id: string;
  assignment_id: string;
  user_id: string;
  group_id?: string;
  file_url?: string;
  submitted_at: string;
  original_filename?: string;
  status: 'SUBMITTED' | 'PENDING';
  semester_id?: string;
  is_archived?: boolean;
  bytes?: number;
}

export interface Resource {
  description?: string;
  id: string;
  title: string;
  about: string;
  course_unit_id: string;
  type: 'Notes' | 'References' | 'Past Papers';
  file_url: string;
  uploader_id?: string;
  uploaded_by: string;
  uploaded_at: string;
  downloads_count: number;
  views_count: number;
  version: string;
  keywords: string[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  semester_id?: string;
  is_archived?: boolean;
  bytes?: number;
}

export interface Notebook {
  id: string;
  title: string;
  about: string;
  link: string;
  labels: string[];
  type: 'NotebookLM' | 'Gemini Gem' | 'Custom GPT' | 'Gallery' | 'Custom AI';
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  course_unit_id?: string;
  uploaded_by?: string;
  uploader_id?: string;
  created_at?: string;
  views_count?: number;
  clicks_count?: number;
}

export interface StaticPhoto {
  id: string;
  image_data: string;
  updated_at: string;
}

