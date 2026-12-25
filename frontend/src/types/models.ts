export interface User {
  id: number;
  email: string;
  role: "user" | "admin" | string;
  created_at?: string;
}

export type JobStatus = "queued" | "processing" | "retrying" | "completed" | "failed";

export interface Job {
  id: number;
  user_id: number;
  status: JobStatus | string;
  progress: number;
  message: string | null;
  output_file: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiErrorShape {
  error: string;
  code?: string;
  errorId?: string;
}