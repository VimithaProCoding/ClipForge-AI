import { apiFetch } from "./api";

export interface JobSummary {
  id: string;
  status: string;
  progress: number;
  createdAt?: string;
}

export interface JobDetail extends JobSummary {
  message?: string;
  error?: string | null;
  outputFile?: string | null;
  musicOutput?: string | null;
}

export type JobDownloadVariant = "main" | "music";

export interface CreateJobOptions {
  language?: string;
  aiModel?: string;
  musicType?: string;
  clipCount?: number;
}

function normalizeJobSummary(raw: any): JobSummary {
  const job = raw?.job ?? raw ?? {};
  return {
    id: String(job.id ?? job.jobId ?? job._id ?? ""),
    status: String(job.status ?? "pending"),
    progress: Number(job.progress ?? 0),
    createdAt: job.createdAt ?? job.created_at,
  };
}

function normalizeJobDetail(raw: any): JobDetail {
  const job = raw?.job ?? raw ?? {};
  return {
    ...normalizeJobSummary(job),
    message: job.message ?? job.stepMessage ?? undefined,
    error: job.error ?? job.errorMessage ?? null,
    outputFile: job.outputFile ?? job.output_file ?? null,
    musicOutput: job.music_output_path ?? null,
  };
}

export async function listJobs(): Promise<JobSummary[]> {
  const res = await apiFetch("/api/jobs", { method: "GET" });
  const data = await res.json();
  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.jobs)
      ? data.jobs
      : [];
  return list.map(normalizeJobSummary);
}

export async function getJob(jobId: string): Promise<JobDetail> {
  const res = await apiFetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
    method: "GET",
  });
  const data = await res.json();
  return normalizeJobDetail(data);
}

export async function createJob(
  file: File,
  options: CreateJobOptions = {}
): Promise<JobDetail> {
  const formData = new FormData();
  formData.append("video", file);

  if (options.language) formData.append("language", options.language);
  if (options.aiModel) formData.append("aiModel", options.aiModel);
  if (options.musicType) formData.append("musicType", options.musicType);
  if (options.clipCount !== undefined) {
    formData.append("clipCount", String(options.clipCount));
  }

  const res = await apiFetch("/api/jobs", {
    method: "POST",
    body: formData,
  });
  const data = await res.json();
  return normalizeJobDetail(data);
}

export async function downloadJobBlob(
  jobId: string,
  variant: JobDownloadVariant = "main"
): Promise<Blob> {
  const query = variant === "music" ? "?variant=music" : "";
  const res = await apiFetch(
    `/api/jobs/${encodeURIComponent(jobId)}/download${query}`,
    { method: "GET" }
  );
  return res.blob();
}