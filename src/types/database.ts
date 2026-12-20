export type Role = "owner" | "main_admin" | "category_head" | "checker" | "observer";

export type ApplicationStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "needs_info"
  | "interview_invited"
  | "approved"
  | "rejected"
  | "withdrawn";

export type InterviewStatus = "pending" | "completed" | "cancelled";

export type ServerCode = "nevsky" | "baltyisky";

export type NotificationType =
  | "new_application"
  | "status_change"
  | "interview_scheduled"
  | "interview_cancelled"
  | "interview_reminder"
  | "category_closed"
  | "setting_toggled"
  | "role_change";

export interface Profile {
  id: string;
  role: Role;
  server_access?: ServerCode[] | null;
  category_access?: string[] | null;
  full_name: string | null;
  avatar_url: string | null;
  discord_tag: string | null;
  age_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface Server {
  id: string;
  name: string;
  code: ServerCode;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ApplicationCategory {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ApplicationSetting {
  id: string;
  server_id: string;
  category_id: string;
  is_open: boolean;
  close_reason: string | null;
  close_message: string | null;
  open_date: string | null;
  close_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Application {
  id: string;
  server_id: string;
  category_id: string;
  applicant_profile_id: string | null;
  status: ApplicationStatus;
  applicant_nickname: string;
  applicant_static_id: string | null;
  applicant_discord: string | null;
  applicant_age: number | null;
  reglement_accepted: boolean;
  reglement_version: string | null;
  data_consent: boolean;
  secret_code_hash: string;
  secret_code_used: boolean;
  secret_code_attempts: number;
  secret_code_max_attempts: number;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
}

export interface ApplicationAnswer {
  id: string;
  application_id: string;
  step_number: number;
  field_name: string;
  field_type: string;
  answer_text: string | null;
  answer_data: Json;
  is_valid: boolean;
  validation_error: string | null;
  created_at: string;
}

export interface ApplicationHistory {
  id: string;
  application_id: string;
  old_status: ApplicationStatus | null;
  new_status: ApplicationStatus;
  changed_by: string | null;
  change_reason: string | null;
  change_context: string;
  created_at: string;
}

export interface ApplicationAssignment {
  id: string;
  application_id: string;
  checker_profile_id: string;
  assigned_at: string;
  assigned_by: string | null;
  notes: string | null;
}

export interface ApplicationComment {
  id: string;
  application_id: string;
  commented_by: string;
  comment_text: string;
  comment_type: string;
  visibility: string;
  created_at: string;
}

export interface Interview {
  id: string;
  application_id: string;
  assigned_to: string | null;
  scheduled_at: string | null;
  duration_minutes: number;
  status: InterviewStatus;
  outcome_text: string | null;
  interview_notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TelegramLink {
  id: string;
  user_profile_id: string;
  telegram_user_id: number;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  is_active: boolean;
  last_notification_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_profile_id: string | null;
  entity_type: string;
  entity_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  delivery_method: string;
  is_sent: boolean;
  sent_at: string | null;
  delivery_error: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  performed_by: string;
  details: Json;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface RoleRow {
  id: string;
  name: string;
  description: string | null;
  is_system_role: boolean;
  created_at: string;
  updated_at: string;
}

export interface Permission {
  id: string;
  role_id: string;
  resource: string;
  action: string;
  category_scope: string | null;
  server_scope: ServerCode | null;
  created_at: string;
}

export interface Json {
  [key: string]: any;
}
