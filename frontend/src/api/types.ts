export type Role = "ADMIN" | "TEAM_MEMBER" | "CLIENT";
export type ReviewStatus = "PENDING_REVIEW" | "CHANGES_REQUESTED" | "APPROVED" | "REJECTED";
export type ProjectStatus = "ACTIVE" | "ON_HOLD" | "COMPLETED" | "ARCHIVED";
export type RevisionStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";
export type Decision = "APPROVED" | "REJECTED" | "CHANGES_REQUESTED";

export interface Person { id: string; name: string; role: Role }
export interface User extends Person {
  email: string;
  isActive: boolean;
  clientId: string | null;
  client: { id: string; companyName: string } | null;
  createdAt: string;
}
export interface Client {
  id: string; companyName: string; contactName: string; contactEmail: string; phone: string | null; isActive: boolean;
  _count: { projects: number; users: number };
}
export interface Project {
  id: string; name: string; description: string; status: ProjectStatus; clientId: string; updatedAt: string;
  client: { id: string; companyName: string };
  _count: { submissions: number; members: number };
}
export interface SubmissionSummary {
  id: string; title: string; status: ReviewStatus; latestVersion: number; updatedAt: string;
  versions: { id: string; fileType: string; createdAt: string }[];
}
export interface SubmissionListItem extends SubmissionSummary {
  project: { id: string; name: string; client: { companyName: string } };
}
export interface ProjectDetail extends Omit<Project, "_count" | "client"> {
  client: { id: string; companyName: string; contactName: string };
  members: { user: { id: string; name: string; email: string } }[];
  submissions: SubmissionSummary[];
}
export interface Approval { id: string; decision: Decision; explanation: string | null; decidedAt: string; decidedBy: Person }
export interface Version {
  id: string; versionNumber: number; fileName: string; fileType: string; fileSize: number; description: string;
  status: ReviewStatus; createdAt: string; uploadedBy: Person; approvals: Approval[];
}
export interface Comment {
  id: string; body: string; createdAt: string; author: Person; versionId: string;
  version: { versionNumber: number };
  revision: { id: string; status: RevisionStatus } | null;
}
export interface Submission {
  id: string; title: string; status: ReviewStatus; latestVersion: number; allowDownload: boolean;
  project: { id: string; name: string; status: ProjectStatus; client: { companyName: string } };
  versions: Version[];
  comments: Comment[];
}
export interface Revision {
  id: string; status: RevisionStatus; createdAt: string; resolvedAt: string | null;
  submission: { id: string; title: string; project: { id: string; name: string } };
  version: { versionNumber: number };
  comment: { body: string };
  createdBy: Person;
  resolvedBy: Person | null;
  responses: { id: string; message: string; statusAfter: RevisionStatus; createdAt: string; author: Person }[];
}
export interface ApprovalRecord extends Approval {
  version: { versionNumber: number; submission: { id: string; title: string; project: { name: string } } };
}
export interface Activity {
  id: string; type: string; message: string; createdAt: string;
  user: { name: string; role: Role };
  project?: { id: string; name: string };
}
export interface Notification { id: string; title: string; message: string; link: string; readAt: string | null; createdAt: string }
export interface Notifications { items: Notification[]; unread: number }
export interface Dashboard {
  totals: {
    clients: number | null; projects: number; submissions: number; pending: number; approved: number;
    changesRequested: number; outstandingRevisions: number;
  };
  approvalChart: { status: ReviewStatus; count: number }[];
  projectChart: { status: ProjectStatus; count: number }[];
  pending: { id: string; title: string; latestVersion: number; updatedAt: string; project: { id: string; name: string } }[];
  activity: Activity[];
}
export interface Report { title: string; columns: string[]; rows: (string | number)[][] }
