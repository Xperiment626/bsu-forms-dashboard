import type {
  AnalyticsSummary,
  DepartmentScope,
  DepartmentStat,
  FormFilter,
  FormSummary,
  FormVolume,
  FormWithFields,
  GlobalSearchResult,
  Paged,
  SubmissionDetail,
  SubmissionExport,
  SubmissionFilter,
  SubmissionListItem,
  SubmissionStatus,
  TimeseriesPoint,
  TreeGrouping,
  TreeNode,
} from './types';

/**
 * The data access seam.
 *
 * Nothing above this interface knows where form data comes from. Today the only
 * implementation is in-memory (src/data/mock). In phase 2 a second implementation
 * backed by PostgreSQL + blob storage is added and the binding in src/data/index.ts
 * changes — no route handler and no component should need to move.
 *
 * Every read takes a DepartmentScope. The mock always receives 'all', but threading
 * it through now means per-department authorization is later a WHERE clause rather
 * than an architectural change.
 */
export interface FormsRepository {
  getTree(scope: DepartmentScope, grouping: TreeGrouping): Promise<TreeNode[]>;

  listForms(scope: DepartmentScope, filter: FormFilter): Promise<FormSummary[]>;

  getForm(scope: DepartmentScope, id: string): Promise<FormWithFields | null>;

  listSubmissions(
    scope: DepartmentScope,
    formId: string,
    filter: SubmissionFilter,
  ): Promise<Paged<SubmissionListItem>>;

  getSubmission(scope: DepartmentScope, id: string): Promise<SubmissionDetail | null>;

  /**
   * All submissions matching `filter`, up to `limit`, with their attachments — for
   * spreadsheet export. Separate from listSubmissions because it is unpaginated and
   * needs attachment rows; a real implementation would stream or cursor this rather
   * than materialising it, which is why the cap is an explicit argument.
   */
  getSubmissionsForExport(
    scope: DepartmentScope,
    formId: string,
    filter: SubmissionFilter,
    limit: number,
  ): Promise<SubmissionExport | null>;

  updateSubmissionStatus(
    scope: DepartmentScope,
    id: string,
    status: SubmissionStatus,
  ): Promise<void>;

  search(scope: DepartmentScope, query: string): Promise<GlobalSearchResult>;

  getAnalyticsSummary(scope: DepartmentScope): Promise<AnalyticsSummary>;

  getTimeseries(scope: DepartmentScope, days: number): Promise<TimeseriesPoint[]>;

  getByDepartment(scope: DepartmentScope): Promise<DepartmentStat[]>;

  getTopForms(scope: DepartmentScope, limit: number): Promise<FormVolume[]>;

  /** Resolves the attachment's storage key, or null if it is out of scope / missing. */
  getAttachmentBlobKey(
    scope: DepartmentScope,
    attachmentId: string,
  ): Promise<{ blobKey: string; filename: string; contentType: string } | null>;
}

export interface SignedUrl {
  url: string;
  expiresAt: string;
}

/**
 * Storage seam for attachments.
 *
 * The contract that matters: the API authorizes a request and mints a short-lived
 * URL; the browser then fetches the bytes directly. The API never proxies file
 * content. The mock implementation serves local placeholder files through an
 * HMAC-signed route so the round trip has production shape from day one.
 */
export interface StorageAdapter {
  getSignedUrl(blobKey: string, ttlSeconds: number): Promise<SignedUrl>;
}
