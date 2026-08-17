/**
 * Core domain types.
 *
 * These are deliberately shaped like the database tables they will become in phase 2,
 * so that swapping the mock repository for a real one is a transcription rather than
 * a redesign. See src/data/index.ts for the swap point.
 */

export type FormStatus = 'active' | 'archived';
export type SubmissionStatus = 'new' | 'read' | 'archived';

export type FieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'date'
  | 'select'
  | 'textarea'
  | 'number'
  | 'file';

export interface Site {
  id: string;
  name: string;
  hostname: string;
}

export interface Department {
  id: string;
  siteId: string;
  name: string;
  slug: string;
}

export interface Form {
  id: string;
  departmentId: string;
  name: string;
  slug: string;
  sitecoreItemId: string;
  /** Path in the Sitecore content tree. Deliberately of varying depth — see §04. */
  sitecorePath: string;
  status: FormStatus;
  createdAt: string;
}

export interface FormField {
  id: string;
  formId: string;
  /** The key inside Submission.data. This pairing is what makes one generic renderer work. */
  key: string;
  label: string;
  type: FieldType;
  sortOrder: number;
  options?: string[];
}

export interface Submission {
  id: string;
  formId: string;
  submittedAt: string;
  status: SubmissionStatus;
  /**
   * Untyped bag of answers keyed by FormField.key. Forms are heterogeneous, so there is
   * no field-per-form type. Becomes a JSONB column in phase 2 — keep it loose.
   */
  data: Record<string, unknown>;
  sourceUrl: string;
}

export interface Attachment {
  id: string;
  submissionId: string;
  fieldKey: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  /** A storage path, never a URL. URLs are minted per request and expire. */
  blobKey: string;
}

/* ------------------------------------------------------------------ */
/* View models returned by the repository                              */
/* ------------------------------------------------------------------ */

export type TreeNodeKind = 'site' | 'department' | 'group';

export interface TreeNode {
  id: string;
  label: string;
  kind: TreeNodeKind;
  /** Total submissions beneath this node. */
  count: number;
  /** Unread submissions beneath this node. */
  unread: number;
  formCount: number;
  children?: TreeNode[];
}

export interface FormSummary extends Form {
  departmentName: string;
  siteName: string;
  submissionCount: number;
  unreadCount: number;
  lastSubmissionAt: string | null;
}

export interface FormWithFields {
  form: FormSummary;
  fields: FormField[];
}

export interface SubmissionListItem {
  id: string;
  formId: string;
  submittedAt: string;
  status: SubmissionStatus;
  data: Record<string, unknown>;
  attachmentCount: number;
}

export interface SubmissionDetail {
  submission: Submission;
  form: FormSummary;
  fields: FormField[];
  attachments: Attachment[];
}

export interface Paged<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface SubmissionExportRow {
  submission: Submission;
  attachments: Attachment[];
}

/**
 * Everything needed to render one form's submissions as a spreadsheet: the field
 * metadata that becomes the header row, and the rows themselves.
 */
export interface SubmissionExport {
  form: FormSummary;
  fields: FormField[];
  rows: SubmissionExportRow[];
  /** How many rows matched the filter, before the export cap was applied. */
  totalMatching: number;
  /** The cap that was applied. */
  limit: number;
  /** True when the cap trimmed the result. Surfaced in the file and the UI — never silently. */
  truncated: boolean;
}

export interface TimeseriesPoint {
  /** ISO date, YYYY-MM-DD */
  date: string;
  count: number;
}

export interface DepartmentStat {
  departmentId: string;
  departmentName: string;
  total: number;
  unread: number;
}

export interface FormVolume {
  formId: string;
  formName: string;
  departmentName: string;
  count: number;
}

export interface AnalyticsSummary {
  submissions30d: number;
  submissionsPrev30d: number;
  /** null when the previous window had no submissions (no meaningful ratio). */
  deltaPct: number | null;
  unreadTotal: number;
  activeForms: number;
  totalForms: number;
  attachmentCount: number;
  attachmentBytes: number;
}

/* ------------------------------------------------------------------ */
/* Filters                                                             */
/* ------------------------------------------------------------------ */

/**
 * Which departments the caller is allowed to see. The mock always passes 'all',
 * but every read method threads this through so per-department authorization
 * later is a filter argument rather than a refactor.
 */
export type DepartmentScope = string[] | 'all';

export interface FormFilter {
  siteId?: string;
  departmentId?: string;
  /** Sitecore content path prefix, used when browsing by path instead of department. */
  pathPrefix?: string;
  q?: string;
  status?: FormStatus;
}

export interface SubmissionFilter {
  /** ISO date, inclusive. */
  from?: string;
  /** ISO date, inclusive. */
  to?: string;
  status?: SubmissionStatus;
  q?: string;
  limit?: number;
  offset?: number;
}

export interface GlobalSearchResult {
  forms: FormSummary[];
  submissions: Array<{
    submission: SubmissionListItem;
    formName: string;
    departmentName: string;
  }>;
}

export type TreeGrouping = 'department' | 'path';
