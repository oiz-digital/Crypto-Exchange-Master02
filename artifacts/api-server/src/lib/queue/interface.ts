import type { QueueName, JobDataMap } from "./jobs.js";

export type JobOptions = {
  delay?: number;
  attempts?: number;
  backoff?: { type: "exponential" | "fixed"; delay: number };
  priority?: number;
  removeOnComplete?: boolean | number;
  removeOnFail?: boolean | number;
};

export type JobStatus = "waiting" | "active" | "completed" | "failed" | "delayed";

export type QueueStats = {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
};

export type JobInfo = {
  id: string;
  name: string;
  data: unknown;
  status: JobStatus;
  attemptsMade: number;
  timestamp: number;
  failedReason?: string;
};

export interface IQueueProvider {
  readonly name: string;
  readonly isConnected: boolean;

  enqueue<Q extends QueueName>(
    queue: Q,
    jobName: string,
    data: JobDataMap[Q],
    opts?: JobOptions
  ): Promise<string>;

  getQueueStats(queue: QueueName): Promise<QueueStats>;
  getAllQueueStats(): Promise<QueueStats[]>;
  getFailedJobs(queue: QueueName, limit?: number): Promise<JobInfo[]>;
  retryJob(queue: QueueName, jobId: string): Promise<void>;
  cleanQueue(queue: QueueName, grace?: number): Promise<void>;

  close(): Promise<void>;
}
