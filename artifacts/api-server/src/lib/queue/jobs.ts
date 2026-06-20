export type NotificationJobData = {
  userId: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
};

export type EmailJobData = {
  to: string;
  subject: string;
  body: string;
  template?: string;
  templateData?: Record<string, unknown>;
};

export type AuditJobData = {
  userId: string;
  action: string;
  entity: string;
  entityId?: string;
  ip?: string;
  metadata?: Record<string, unknown>;
};

export type BroadcastJobData = {
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  targetRole?: "all" | "user" | "admin";
};

export const QUEUES = {
  NOTIFICATION: "notification",
  EMAIL: "email",
  AUDIT: "audit",
  BROADCAST: "broadcast",
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export type JobDataMap = {
  [QUEUES.NOTIFICATION]: NotificationJobData;
  [QUEUES.EMAIL]: EmailJobData;
  [QUEUES.AUDIT]: AuditJobData;
  [QUEUES.BROADCAST]: BroadcastJobData;
};
