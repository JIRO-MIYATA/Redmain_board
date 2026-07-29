export interface Issue {
  id: number;
  subject: string;
  project: string;
  tracker: string;
  status: string;
  priority: string;
  assigned_to: string;
  due_date: string | null;
  updated_on: string;
  estimated_hours: number;
  spent_hours: number;
  parent_id: number | null;
  inquiry_channel: string;
}

export interface TimeEntry {
  id: number;
  user: string;
  date: string;
  hours: number;
  issue_id: number | null;
  issue_subject: string;
  comments: string;
  activity: string;
}

export interface DashboardMeta {
  projects: string[];
  statuses: string[];
  priorities: string[];
  assignees: string[];
}

export interface DashboardData {
  issues: Issue[];
  timeEntries: TimeEntry[];
  pastFiftySixDays: string[];
  meta: DashboardMeta;
}

export interface ApiResponse {
  success: boolean;
  lastSync: string | null;
  isSyncing: boolean;
  error: string | null;
  redmineUrl?: string;
  data: DashboardData | null;
}
