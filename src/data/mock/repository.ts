import type { FormsRepository } from '../repository';
import type {
  AnalyticsSummary,
  Attachment,
  Department,
  DepartmentScope,
  DepartmentStat,
  Form,
  FormField,
  FormFilter,
  FormSummary,
  FormVolume,
  FormWithFields,
  GlobalSearchResult,
  Paged,
  Site,
  Submission,
  SubmissionDetail,
  SubmissionExport,
  SubmissionFilter,
  SubmissionListItem,
  SubmissionStatus,
  TimeseriesPoint,
  TreeGrouping,
  TreeNode,
} from '../types';
import { generate, type MockDataset } from './generate';

const MS_PER_DAY = 86_400_000;

/**
 * Artificial latency.
 *
 * Deliberate: without it every screen resolves synchronously and the loading and
 * error states never get built properly. Real data will not be free, so the POC
 * should not pretend otherwise.
 */
function delay(): Promise<void> {
  const ms = 150 + Math.random() * 250;
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function inScope(departmentId: string, scope: DepartmentScope): boolean {
  return scope === 'all' || scope.includes(departmentId);
}

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

export class MockFormsRepository implements FormsRepository {
  private data: MockDataset;
  private sitesById = new Map<string, Site>();
  private departmentsById = new Map<string, Department>();
  private formsById = new Map<string, Form>();
  private fieldsByForm = new Map<string, FormField[]>();
  private submissionsByForm = new Map<string, Submission[]>();
  private submissionsById = new Map<string, Submission>();
  private attachmentsBySubmission = new Map<string, Attachment[]>();
  private attachmentsById = new Map<string, Attachment>();

  constructor(dataset: MockDataset = generate()) {
    this.data = dataset;
    this.index();
  }

  private index(): void {
    for (const s of this.data.sites) this.sitesById.set(s.id, s);
    for (const d of this.data.departments) this.departmentsById.set(d.id, d);
    for (const f of this.data.forms) {
      this.formsById.set(f.id, f);
      this.fieldsByForm.set(f.id, []);
      this.submissionsByForm.set(f.id, []);
    }
    for (const field of this.data.fields) {
      this.fieldsByForm.get(field.formId)?.push(field);
    }
    for (const list of Array.from(this.fieldsByForm.values())) {
      list.sort((a, b) => a.sortOrder - b.sortOrder);
    }
    for (const sub of this.data.submissions) {
      this.submissionsById.set(sub.id, sub);
      this.submissionsByForm.get(sub.formId)?.push(sub);
    }
    for (const att of this.data.attachments) {
      this.attachmentsById.set(att.id, att);
      const list = this.attachmentsBySubmission.get(att.submissionId);
      if (list) list.push(att);
      else this.attachmentsBySubmission.set(att.submissionId, [att]);
    }
  }

  /* --------------------------- helpers --------------------------- */

  private scopedForms(scope: DepartmentScope): Form[] {
    return this.data.forms.filter((f) => inScope(f.departmentId, scope));
  }

  private summarize(form: Form): FormSummary {
    const dept = this.departmentsById.get(form.departmentId);
    const site = dept ? this.sitesById.get(dept.siteId) : undefined;
    const subs = this.submissionsByForm.get(form.id) ?? [];
    let unread = 0;
    let last: string | null = null;
    for (const s of subs) {
      if (s.status === 'new') unread += 1;
      if (last === null || s.submittedAt > last) last = s.submittedAt;
    }
    return {
      ...form,
      departmentName: dept?.name ?? 'Unknown',
      siteName: site?.name ?? 'Unknown',
      submissionCount: subs.length,
      unreadCount: unread,
      lastSubmissionAt: last,
    };
  }

  private scopedSubmissions(scope: DepartmentScope): Submission[] {
    if (scope === 'all') return this.data.submissions;
    const allowed = new Set(
      this.scopedForms(scope).map((f) => f.id),
    );
    return this.data.submissions.filter((s) => allowed.has(s.formId));
  }

  /* --------------------------- tree --------------------------- */

  async getTree(scope: DepartmentScope, grouping: TreeGrouping): Promise<TreeNode[]> {
    await delay();
    const forms = this.scopedForms(scope);
    const summaries = forms.map((f) => this.summarize(f));

    if (grouping === 'path') return this.buildPathTree(summaries);

    return this.data.sites
      .map((site) => {
        const depts = this.data.departments.filter((d) => d.siteId === site.id);
        const children: TreeNode[] = [];
        for (const dept of depts) {
          const deptForms = summaries.filter((f) => f.departmentId === dept.id);
          if (deptForms.length === 0) continue;
          children.push({
            id: dept.id,
            label: dept.name,
            kind: 'department',
            count: deptForms.reduce((n, f) => n + f.submissionCount, 0),
            unread: deptForms.reduce((n, f) => n + f.unreadCount, 0),
            formCount: deptForms.length,
          });
        }
        return {
          id: site.id,
          label: site.hostname,
          kind: 'site' as const,
          count: children.reduce((n, c) => n + c.count, 0),
          unread: children.reduce((n, c) => n + c.unread, 0),
          formCount: children.reduce((n, c) => n + c.formCount, 0),
          children,
        };
      })
      .filter((node) => (node.children?.length ?? 0) > 0);
  }

  /**
   * Groups by Sitecore content path instead of department. Included precisely so the
   * two can be compared: migrated paths are of uneven depth, which is the argument
   * against using them as the primary hierarchy.
   */
  private buildPathTree(summaries: FormSummary[]): TreeNode[] {
    interface Bucket {
      node: TreeNode;
      children: Map<string, Bucket>;
    }
    const roots = new Map<string, Bucket>();

    for (const form of summaries) {
      const segments = form.sitecorePath
        .replace(/^\/sitecore\/content\//, '')
        .split('/')
        .filter(Boolean);
      // Last segment is the form item itself; group by the folders above it.
      const folders = segments.slice(0, -1);
      let level = roots;
      let path = '';

      for (const segment of folders) {
        path = path ? `${path}/${segment}` : segment;
        let next = level.get(segment);
        if (!next) {
          next = {
            node: {
              id: `path:${path}`,
              label: segment,
              kind: 'group',
              count: 0,
              unread: 0,
              formCount: 0,
              children: [],
            },
            children: new Map(),
          };
          level.set(segment, next);
        }
        next.node.count += form.submissionCount;
        next.node.unread += form.unreadCount;
        next.node.formCount += 1;
        level = next.children;
      }
    }

    const materialize = (bucket: Bucket): TreeNode => ({
      ...bucket.node,
      children: Array.from(bucket.children.values()).map(materialize),
    });

    return Array.from(roots.values()).map(materialize);
  }

  /* --------------------------- forms --------------------------- */

  async listForms(scope: DepartmentScope, filter: FormFilter): Promise<FormSummary[]> {
    await delay();
    const q = filter.q?.trim().toLowerCase();
    return this.scopedForms(scope)
      .map((f) => this.summarize(f))
      .filter((f) => {
        if (filter.departmentId && f.departmentId !== filter.departmentId) return false;
        if (filter.siteId) {
          const dept = this.departmentsById.get(f.departmentId);
          if (!dept || dept.siteId !== filter.siteId) return false;
        }
        if (filter.pathPrefix && !f.sitecorePath.startsWith(filter.pathPrefix)) return false;
        if (filter.status && f.status !== filter.status) return false;
        if (q) {
          const haystack = `${f.name} ${f.departmentName} ${f.sitecorePath}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.submissionCount - a.submissionCount);
  }

  async getForm(scope: DepartmentScope, id: string): Promise<FormWithFields | null> {
    await delay();
    const form = this.formsById.get(id);
    if (!form || !inScope(form.departmentId, scope)) return null;
    return {
      form: this.summarize(form),
      fields: this.fieldsByForm.get(id) ?? [],
    };
  }

  /* --------------------------- submissions --------------------------- */

  /**
   * Shared filter predicate for the submissions of one form. Used by both the paged
   * list and the export, so the two can never disagree about what a filter means —
   * exporting "what you are looking at" depends on that.
   */
  private matchingSubmissions(formId: string, filter: SubmissionFilter): Submission[] {
    const q = filter.q?.trim().toLowerCase();
    return (this.submissionsByForm.get(formId) ?? []).filter((s) => {
      if (filter.status && s.status !== filter.status) return false;
      const day = dayKey(s.submittedAt);
      if (filter.from && day < filter.from) return false;
      if (filter.to && day > filter.to) return false;
      if (q) {
        const haystack = Object.values(s.data).join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  async listSubmissions(
    scope: DepartmentScope,
    formId: string,
    filter: SubmissionFilter,
  ): Promise<Paged<SubmissionListItem>> {
    await delay();
    const form = this.formsById.get(formId);
    if (!form || !inScope(form.departmentId, scope)) {
      return { items: [], total: 0, limit: filter.limit ?? 25, offset: filter.offset ?? 0 };
    }

    const all = this.matchingSubmissions(formId, filter);

    const limit = Math.min(filter.limit ?? 25, 200);
    const offset = filter.offset ?? 0;

    return {
      items: all.slice(offset, offset + limit).map((s) => ({
        id: s.id,
        formId: s.formId,
        submittedAt: s.submittedAt,
        status: s.status,
        data: s.data,
        attachmentCount: this.attachmentsBySubmission.get(s.id)?.length ?? 0,
      })),
      total: all.length,
      limit,
      offset,
    };
  }

  async getSubmission(scope: DepartmentScope, id: string): Promise<SubmissionDetail | null> {
    await delay();
    const submission = this.submissionsById.get(id);
    if (!submission) return null;
    const form = this.formsById.get(submission.formId);
    if (!form || !inScope(form.departmentId, scope)) return null;

    return {
      submission,
      form: this.summarize(form),
      fields: this.fieldsByForm.get(form.id) ?? [],
      attachments: this.attachmentsBySubmission.get(id) ?? [],
    };
  }

  async getSubmissionsForExport(
    scope: DepartmentScope,
    formId: string,
    filter: SubmissionFilter,
    limit: number,
  ): Promise<SubmissionExport | null> {
    await delay();
    const form = this.formsById.get(formId);
    if (!form || !inScope(form.departmentId, scope)) return null;

    const matching = this.matchingSubmissions(formId, filter);
    const capped = matching.slice(0, Math.max(1, limit));

    return {
      form: this.summarize(form),
      fields: this.fieldsByForm.get(formId) ?? [],
      rows: capped.map((submission) => ({
        submission,
        attachments: this.attachmentsBySubmission.get(submission.id) ?? [],
      })),
      totalMatching: matching.length,
      limit,
      truncated: matching.length > capped.length,
    };
  }

  async updateSubmissionStatus(
    scope: DepartmentScope,
    id: string,
    status: SubmissionStatus,
  ): Promise<void> {
    await delay();
    const submission = this.submissionsById.get(id);
    if (!submission) throw new Error(`Submission ${id} not found`);
    const form = this.formsById.get(submission.formId);
    if (!form || !inScope(form.departmentId, scope)) {
      throw new Error(`Submission ${id} not found`);
    }
    // Mutates the in-memory dataset; persists until the server restarts.
    submission.status = status;
  }

  /* --------------------------- search --------------------------- */

  async search(scope: DepartmentScope, query: string): Promise<GlobalSearchResult> {
    await delay();
    const q = query.trim().toLowerCase();
    if (!q) return { forms: [], submissions: [] };

    const forms = this.scopedForms(scope)
      .map((f) => this.summarize(f))
      .filter((f) =>
        `${f.name} ${f.departmentName} ${f.sitecorePath}`.toLowerCase().includes(q),
      )
      .slice(0, 10);

    const submissions: GlobalSearchResult['submissions'] = [];
    for (const s of this.scopedSubmissions(scope)) {
      if (submissions.length >= 25) break;
      const haystack = Object.values(s.data).join(' ').toLowerCase();
      if (!haystack.includes(q)) continue;
      const form = this.formsById.get(s.formId);
      if (!form) continue;
      const dept = this.departmentsById.get(form.departmentId);
      submissions.push({
        submission: {
          id: s.id,
          formId: s.formId,
          submittedAt: s.submittedAt,
          status: s.status,
          data: s.data,
          attachmentCount: this.attachmentsBySubmission.get(s.id)?.length ?? 0,
        },
        formName: form.name,
        departmentName: dept?.name ?? 'Unknown',
      });
    }

    return { forms, submissions };
  }

  /* --------------------------- analytics --------------------------- */

  async getAnalyticsSummary(scope: DepartmentScope): Promise<AnalyticsSummary> {
    await delay();
    const now = Date.now();
    const cutoff30 = now - 30 * MS_PER_DAY;
    const cutoff60 = now - 60 * MS_PER_DAY;

    const forms = this.scopedForms(scope);
    const formIds = new Set(forms.map((f) => f.id));

    let submissions30d = 0;
    let submissionsPrev30d = 0;
    let unreadTotal = 0;

    for (const s of this.data.submissions) {
      if (!formIds.has(s.formId)) continue;
      if (s.status === 'new') unreadTotal += 1;
      const t = Date.parse(s.submittedAt);
      if (t >= cutoff30) submissions30d += 1;
      else if (t >= cutoff60) submissionsPrev30d += 1;
    }

    let attachmentCount = 0;
    let attachmentBytes = 0;
    for (const att of this.data.attachments) {
      const sub = this.submissionsById.get(att.submissionId);
      if (!sub || !formIds.has(sub.formId)) continue;
      attachmentCount += 1;
      attachmentBytes += att.sizeBytes;
    }

    return {
      submissions30d,
      submissionsPrev30d,
      deltaPct:
        submissionsPrev30d === 0
          ? null
          : ((submissions30d - submissionsPrev30d) / submissionsPrev30d) * 100,
      unreadTotal,
      activeForms: forms.filter((f) => f.status === 'active').length,
      totalForms: forms.length,
      attachmentCount,
      attachmentBytes,
    };
  }

  async getTimeseries(scope: DepartmentScope, days: number): Promise<TimeseriesPoint[]> {
    await delay();
    const span = Math.max(1, Math.min(days, 365));
    const formIds = new Set(this.scopedForms(scope).map((f) => f.id));

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const buckets = new Map<string, number>();
    for (let i = span - 1; i >= 0; i -= 1) {
      buckets.set(new Date(today.getTime() - i * MS_PER_DAY).toISOString().slice(0, 10), 0);
    }

    for (const s of this.data.submissions) {
      if (!formIds.has(s.formId)) continue;
      const key = dayKey(s.submittedAt);
      const current = buckets.get(key);
      if (current !== undefined) buckets.set(key, current + 1);
    }

    return Array.from(buckets.entries()).map(([date, count]) => ({ date, count }));
  }

  async getByDepartment(scope: DepartmentScope): Promise<DepartmentStat[]> {
    await delay();
    const stats = new Map<string, DepartmentStat>();
    for (const dept of this.data.departments) {
      if (!inScope(dept.id, scope)) continue;
      stats.set(dept.id, {
        departmentId: dept.id,
        departmentName: dept.name,
        total: 0,
        unread: 0,
      });
    }

    for (const s of this.data.submissions) {
      const form = this.formsById.get(s.formId);
      if (!form) continue;
      const stat = stats.get(form.departmentId);
      if (!stat) continue;
      stat.total += 1;
      if (s.status === 'new') stat.unread += 1;
    }

    return Array.from(stats.values()).sort((a, b) => b.unread - a.unread);
  }

  async getTopForms(scope: DepartmentScope, limit: number): Promise<FormVolume[]> {
    await delay();
    return this.scopedForms(scope)
      .map((form) => {
        const dept = this.departmentsById.get(form.departmentId);
        return {
          formId: form.id,
          formName: form.name,
          departmentName: dept?.name ?? 'Unknown',
          count: this.submissionsByForm.get(form.id)?.length ?? 0,
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, Math.max(1, limit));
  }

  async getAttachmentBlobKey(
    scope: DepartmentScope,
    attachmentId: string,
  ): Promise<{ blobKey: string; filename: string; contentType: string } | null> {
    await delay();
    const att = this.attachmentsById.get(attachmentId);
    if (!att) return null;
    const sub = this.submissionsById.get(att.submissionId);
    if (!sub) return null;
    const form = this.formsById.get(sub.formId);
    if (!form || !inScope(form.departmentId, scope)) return null;
    return { blobKey: att.blobKey, filename: att.filename, contentType: att.contentType };
  }
}
