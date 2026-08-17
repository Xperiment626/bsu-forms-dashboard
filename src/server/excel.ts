import 'server-only';

import writeXlsxFile from 'write-excel-file/node';
import type { Cell, Row, SheetData } from 'write-excel-file/node';
import type {
  FormField,
  SubmissionExport,
  SubmissionFilter,
  SubmissionStatus,
} from '@/data/types';

/**
 * Spreadsheet export for one form's submissions.
 *
 * Runs server-side: the repository is server-only, the export must respect the
 * caller's department scope, and generating the file here means the browser receives
 * a finished workbook rather than a pile of PII to assemble in JavaScript.
 *
 * NOTE for phase 2: an export is a bulk read of FERPA-relevant records leaving the
 * system as a file. It is the single most audit-worthy action in this app — log who
 * exported which form, with which filters, and how many rows, before real data is
 * connected. See src/server/session.ts.
 */

/** Hard cap on rows per export. Surfaced in the file and the UI — never applied silently. */
export const EXPORT_ROW_LIMIT = 10_000;

const HEADER_STYLE = {
  fontWeight: 'bold' as const,
  backgroundColor: '#EDF2F7',
  borderStyle: 'thin' as const,
  borderColor: '#CBD5E0',
  align: 'left' as const,
};

const STATUS_LABELS: Record<SubmissionStatus, string> = {
  new: 'Unread',
  read: 'Read',
  archived: 'Archived',
};

const DATE_TIME_FORMAT = 'mm/dd/yyyy hh:mm';
const DATE_FORMAT = 'mm/dd/yyyy';

/**
 * Parses a date-only string as UTC midnight.
 *
 * Must be UTC, not local. An Excel date is a serial number and the writer derives it
 * from the instant using UTC accessors, so only a UTC-midnight Date lands on a whole
 * number. Anchoring to local midnight instead leaves a fractional remainder equal to
 * the server's offset — harmless west of Greenwich, but east of it the fraction
 * borrows from the integer part and every date-only cell renders a day early.
 *
 * `new Date('2026-08-19')` would also work, but only by accident of ISO parsing;
 * building from parts makes the intent explicit.
 */
function parseDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return Number.isNaN(date.getTime()) ? null : date;
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map(toText).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/** Maps a stored answer onto a typed spreadsheet cell, so Excel sorts and filters it properly. */
function cellFor(field: FormField, raw: unknown): Cell {
  if (raw === null || raw === undefined || raw === '') return null;

  switch (field.type) {
    case 'number': {
      const parsed = typeof raw === 'number' ? raw : Number(raw);
      return Number.isFinite(parsed)
        ? { type: Number, value: parsed }
        : { type: String, value: toText(raw) };
    }
    case 'date': {
      const parsed = parseDateOnly(toText(raw));
      return parsed
        ? { type: Date, value: parsed, format: DATE_FORMAT }
        : { type: String, value: toText(raw) };
    }
    default:
      return { type: String, value: toText(raw) };
  }
}

function columnWidth(header: string, min = 12, max = 42): number {
  return Math.min(max, Math.max(min, header.length + 4));
}

/* ------------------------------------------------------------------ */
/* Sheet 1 — the submissions                                           */
/* ------------------------------------------------------------------ */

function buildSubmissionsSheet(data: SubmissionExport): {
  sheetData: SheetData;
  widths: { width: number }[];
} {
  // File-typed fields carry no value in `data` — the attachment columns cover them.
  const valueFields = data.fields.filter((field) => field.type !== 'file');

  const headers = [
    'Received',
    'Status',
    ...valueFields.map((field) => field.label),
    'Attachments',
    'Attachment files',
    'Submission ID',
  ];

  const headerRow: Row = headers.map((label) => ({
    type: String,
    value: label,
    ...HEADER_STYLE,
  }));

  const rows: Row[] = data.rows.map(({ submission, attachments }) => [
    {
      type: Date,
      value: new Date(submission.submittedAt),
      format: DATE_TIME_FORMAT,
    },
    { type: String, value: STATUS_LABELS[submission.status] },
    ...valueFields.map((field) => cellFor(field, submission.data[field.key])),
    { type: Number, value: attachments.length },
    attachments.length > 0
      ? { type: String, value: attachments.map((a) => a.filename).join('; ') }
      : null,
    { type: String, value: submission.id },
  ]);

  const widths = [
    { width: 19 }, // Received
    { width: 11 }, // Status
    ...valueFields.map((field) => ({
      width: columnWidth(field.label, field.type === 'textarea' ? 40 : 14),
    })),
    { width: 13 }, // Attachments
    { width: 34 }, // Attachment files
    { width: 22 }, // Submission ID
  ];

  return { sheetData: [headerRow, ...rows], widths };
}

/* ------------------------------------------------------------------ */
/* Sheet 2 — provenance                                                */
/* ------------------------------------------------------------------ */

function describeFilters(filter: SubmissionFilter): string[][] {
  const status = filter.status ? STATUS_LABELS[filter.status] : 'All statuses';
  return [
    ['Status', status],
    ['From date', filter.from || 'No lower bound'],
    ['To date', filter.to || 'No upper bound'],
    ['Search term', filter.q || 'None'],
  ];
}

function buildDetailsSheet(
  data: SubmissionExport,
  filter: SubmissionFilter,
  generatedAt: Date,
): SheetData {
  const label = (text: string): Cell => ({ type: String, value: text, fontWeight: 'bold' });
  const value = (text: string): Cell => ({ type: String, value: text });
  const blank: Row = [null, null];

  const rows: SheetData = [
    [{ type: String, value: 'BSU Forms Dashboard — submission export', fontWeight: 'bold', fontSize: 14 }, null],
    blank,
    [label('Form'), value(data.form.name)],
    [label('Department'), value(data.form.departmentName)],
    [label('Site'), value(data.form.siteName)],
    [label('Sitecore path'), value(data.form.sitecorePath)],
    [label('Form status'), value(data.form.status === 'active' ? 'Active' : 'Archived')],
    blank,
    [label('Filters applied'), null],
    ...describeFilters(filter).map(([name, description]): Row => [value(name), value(description)]),
    blank,
    [label('Rows exported'), { type: Number, value: data.rows.length }],
    [label('Rows matching filter'), { type: Number, value: data.totalMatching }],
    [
      label('Generated'),
      { type: Date, value: generatedAt, format: DATE_TIME_FORMAT },
    ],
    [
      label('Time zone'),
      value(
        'All timestamps in this workbook are UTC. The dashboard displays them in your local time, so they may differ by your offset.',
      ),
    ],
  ];

  if (data.truncated) {
    rows.push(blank, [
      {
        type: String,
        value: `TRUNCATED — ${data.totalMatching.toLocaleString('en-US')} rows matched but only the ${data.limit.toLocaleString('en-US')} most recent were exported. Narrow the date range to export the rest.`,
        fontWeight: 'bold',
        textColor: '#9B2C2C',
        wrap: true,
      },
      null,
    ]);
  }

  rows.push(blank, [
    {
      type: String,
      value:
        'SAMPLE DATA — every name, student ID, email, phone number and file referenced in this workbook is synthetic. Emails use the reserved example.edu domain, phone numbers use the 555-01xx range reserved for fiction, and student IDs carry a BSU-MOCK- prefix. This file contains no real student records.',
      fontWeight: 'bold',
      textColor: '#9B2C2C',
      wrap: true,
    },
    null,
  ]);

  return rows;
}

/* ------------------------------------------------------------------ */

export function exportFilename(formSlug: string, generatedAt: Date): string {
  const stamp = [
    generatedAt.getFullYear(),
    String(generatedAt.getMonth() + 1).padStart(2, '0'),
    String(generatedAt.getDate()).padStart(2, '0'),
  ].join('-');
  return `bsu-${formSlug}-submissions-${stamp}.xlsx`;
}

export async function buildSubmissionsWorkbook(
  data: SubmissionExport,
  filter: SubmissionFilter,
  generatedAt: Date = new Date(),
): Promise<Buffer> {
  const submissions = buildSubmissionsSheet(data);

  return writeXlsxFile(
    [
      {
        data: submissions.sheetData,
        sheet: 'Submissions',
        columns: submissions.widths,
        // Freeze the header so a 5,000-row export stays readable while scrolling.
        stickyRowsCount: 1,
      },
      {
        data: buildDetailsSheet(data, filter, generatedAt),
        sheet: 'Export details',
        columns: [{ width: 24 }, { width: 78 }],
      },
    ],
    { fontFamily: 'Calibri', fontSize: 11 },
  ).toBuffer();
}
