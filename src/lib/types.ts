export type Role = "user" | "admin";

export type TaskStatus = "Not Started" | "In Progress" | "Completed";

export const TASK_STATUSES: TaskStatus[] = [
  "Not Started",
  "In Progress",
  "Completed",
];

/** A user document in the `users` collection. */
export interface User {
  uid: string;
  email: string;
  name: string;
  /** Stored in plaintext to stay compatible with the legacy backend + admin view. */
  password?: string;
  role: Role;
  is_active?: boolean;
  /** Persistent admin-assigned fields (copied onto new tasks). */
  assign_website?: string;
  task_assign_no?: string;
  other_tasks?: string;
  /** Past dates (YYYY-MM-DD) the admin has granted this user permission to fill. */
  backfill_dates?: string[];
  created_at?: Date | string;
}

/** A task document in the `tasks` collection. Keyed by (user_id, date). */
export interface Task {
  user_id: string;
  /** ISO date string, YYYY-MM-DD. */
  date: string;
  owner_name?: string;
  /** Day name, e.g. "Monday". */
  planner?: string;
  status: TaskStatus | string;
  assign_website?: string;
  task_assign_no?: string;
  other_tasks?: string;
  task_updates?: string;
  additional?: string;
  note?: string;
  total_pages_done?: number;
  created_at?: Date | string;
  updated_at?: Date | string;
}

/** The minimal user data carried in the session cookie. */
export interface SessionUser {
  uid: string;
  email: string;
  role: Role;
  name: string;
}

/** An in-app notification for a user (e.g. admin assigned new work). */
export interface AppNotification {
  user_id: string;
  message: string;
  type?: "assignment" | "info";
  link?: string;
  read: boolean;
  created_at: Date | string;
}

/** Notification shape sent to the client (with stringified id). */
export interface NotificationDTO {
  id: string;
  message: string;
  type: string;
  link?: string;
  read: boolean;
  created_at: string;
}
