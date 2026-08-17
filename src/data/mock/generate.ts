import type {
  Attachment,
  Department,
  Form,
  FormField,
  Site,
  Submission,
  SubmissionStatus,
} from '../types';
import {
  CITIES,
  DEPARTMENTS,
  FIRST_NAMES,
  FORMS,
  HIGH_SCHOOLS,
  LAST_NAMES,
  SITES,
  STREETS,
  type FieldSpec,
  type FormSpec,
} from './catalog';
import { chance, mulberry32, pick, poisson, randInt, type Rng } from './prng';

const BASE_SEED = 0x42535546; // "BSUF"

/** How much history to generate. A full year so every window has data with real shape. */
const HISTORY_DAYS = 365;

/**
 * Weekday rhythm. University offices are weekday operations; weekend volume is a
 * fraction of it, and Friday tails off. Without this the daily chart is flat noise.
 */
const DAY_OF_WEEK_FACTOR = [0.3, 1.12, 1.06, 1.0, 0.97, 0.84, 0.26]; // Sun..Sat

/**
 * How likely a submission is still unread, per department. Deliberately uneven:
 * a backlog chart where every bar is the same height tells you nothing.
 */
const UNREAD_PROPENSITY: Record<string, number> = {
  admissions: 0.16,
  registrar: 0.21,
  'financial-aid': 0.47,
  housing: 0.54,
  'student-life': 0.24,
  athletics: 0.29,
};

const MS_PER_DAY = 86_400_000;

export interface MockDataset {
  sites: Site[];
  departments: Department[];
  forms: Form[];
  fields: FormField[];
  submissions: Submission[];
  attachments: Attachment[];
  generatedAt: string;
}

/* ------------------------------------------------------------------ */
/* Value generation                                                    */
/* ------------------------------------------------------------------ */

const SENTENCES: Record<string, string[]> = {
  generic: [
    'Please let me know what the next steps are.',
    'I was not able to find this information on the website.',
    'Following up on my earlier enquiry from last week.',
    'Any guidance would be appreciated, thank you.',
    'I am happy to provide additional documentation if needed.',
  ],
  reason: [
    'Change of circumstances following a family relocation.',
    'Schedule conflict with a required clinical placement.',
    'Medical leave recommended by my physician.',
    'Accepted a full-time position starting next term.',
    'Transferring to be closer to family support.',
  ],
  accommodations: [
    'Wheelchair access required for all buildings on the route.',
    'Please provide materials in large print.',
    'ASL interpreter requested if available.',
    'No accommodations needed, thank you.',
    'Quiet space needed between sessions.',
  ],
  description: [
    'Radiator is not producing heat and the valve appears stuck.',
    'Kitchen sink drains very slowly and backs up during use.',
    'Overhead light flickers intermittently through the evening.',
    'Window latch is broken and the window will not stay closed.',
    'Door lock sticks and requires several attempts to open.',
  ],
  essay: [
    'Growing up in a small district, I learned early that access to good teaching is not evenly distributed. That shaped what I want to study and who I want to serve after graduation.',
    'I have worked part-time since my sophomore year while maintaining a full course load. Balancing both taught me more about planning than any single class did.',
    'My interest in this field began with a summer volunteer placement at a regional clinic, where I saw how much of care delivery is really logistics and communication.',
  ],
  need: [
    'My family income decreased significantly this year following a layoff.',
    'I am financing my education independently without family contribution.',
    'Unexpected medical costs have reduced what my family can contribute this year.',
  ],
  purpose: [
    'Our organization brings together students interested in environmental policy through monthly speakers and service projects.',
    'We provide peer tutoring in introductory mathematics and statistics courses.',
    'A social and cultural group organising events that celebrate our members traditions.',
  ],
};

interface PersonContext {
  first: string;
  last: string;
  email: string;
  studentId: string;
}

function makePerson(rng: Rng): PersonContext {
  const first = pick(rng, FIRST_NAMES);
  const last = pick(rng, LAST_NAMES);
  const suffix = randInt(rng, 10, 99);
  return {
    first,
    last,
    email: `${first.toLowerCase()}.${last.toLowerCase().replace(/[^a-z]/g, '')}${suffix}@example.edu`,
    studentId: `BSU-MOCK-${randInt(rng, 100000, 999999)}`,
  };
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function valueFor(
  field: FieldSpec,
  rng: Rng,
  person: PersonContext,
  submittedAt: Date,
): unknown {
  switch (field.key) {
    case 'firstName':
      return person.first;
    case 'lastName':
      return person.last;
    case 'currentName':
      return `${person.first} ${person.last}`;
    case 'newName':
      return `${person.first} ${pick(rng, LAST_NAMES)}`;
    case 'presidentName':
    case 'advisorName':
    case 'instructor':
    case 'recipientName':
    case 'emergencyContact':
    case 'roommateRequest':
      return `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`;
    case 'email':
    case 'presidentEmail':
    case 'contactEmail':
      return person.email;
    case 'phone':
      return `(765) 555-01${String(randInt(rng, 0, 99)).padStart(2, '0')}`;
    case 'studentId':
      return person.studentId;
    case 'dob': {
      const years = randInt(rng, 18, 24);
      const d = new Date(submittedAt);
      d.setFullYear(d.getFullYear() - years);
      d.setMonth(randInt(rng, 0, 11), randInt(rng, 1, 28));
      return isoDate(d);
    }
    case 'address': {
      const c = pick(rng, CITIES);
      return `${randInt(rng, 100, 9899)} ${pick(rng, STREETS)}, ${c.city}, ${c.state} ${c.zip}`;
    }
    case 'city':
      return pick(rng, CITIES).city;
    case 'state':
      return pick(rng, CITIES).state;
    case 'zip':
      return pick(rng, CITIES).zip;
    case 'highSchool':
      return pick(rng, HIGH_SCHOOLS);
    case 'gradYear':
      return submittedAt.getFullYear() + randInt(rng, 0, 3);
    case 'gpa':
      return Number((2 + rng() * 2).toFixed(2));
    case 'partySize':
      return randInt(rng, 1, 6);
    case 'seats':
      return randInt(rng, 1, 6);
    case 'copies':
      return randInt(rng, 1, 4);
    case 'creditsEarned':
    case 'creditsCompleted':
      return randInt(rng, 12, 96);
    case 'memberCount':
      return randInt(rng, 5, 85);
    case 'attendance':
      return randInt(rng, 20, 400);
    case 'heightInches':
      return randInt(rng, 62, 82);
    case 'weightLbs':
      return randInt(rng, 130, 290);
    case 'roomNumber':
      return `${randInt(rng, 1, 4)}${String(randInt(rng, 1, 40)).padStart(2, '0')}`;
    case 'currentRoom':
      return `${pick(rng, ['Studebaker West', 'DeHority', 'Kinghorn', 'Park', 'Noyer'])} ${randInt(rng, 100, 440)}`;
    case 'plateNumber':
      return `${pick(rng, ['MOC', 'TST', 'SMP'])}-${randInt(rng, 100, 999)}`;
    case 'plateState':
      return pick(rng, CITIES).state;
    case 'vehicleMake':
      return pick(rng, [
        'Honda Civic', 'Toyota Corolla', 'Ford Escape', 'Subaru Outback',
        'Chevrolet Malibu', 'Nissan Rogue', 'Jeep Cherokee',
      ]);
    case 'course':
      return `${pick(rng, ['ENGL', 'MATH', 'BIOL', 'HIST', 'PSYC'])} ${randInt(rng, 101, 480)}`;
    case 'orgName':
      return `${pick(rng, ['Sample', 'Northern', 'Lakeside', 'Example'])} ${pick(rng, ['Society', 'Collective', 'Association', 'Club'])}`;
    case 'position':
      return pick(rng, ['Guard', 'Forward', 'Midfielder', 'Goalkeeper', 'Sprinter', 'Defender', 'Setter']);
    case 'highlightVideo':
      return `https://video.example.com/reel/${randInt(rng, 100000, 999999)}`;
    case 'major':
      return pick(rng, ['Nursing', 'Biology', 'Accounting', 'Education', 'Computer Science', 'Psychology']);
    case 'space':
      return pick(rng, [
        'L.A. Pittenger Student Center, Cardinal Hall',
        'Student Center Room 301',
        'Bracken Library Forum',
        'Emens Auditorium Lobby',
        'University Green',
      ]);
    case 'priorInstitution':
      // Transfers into Ball State come heavily from Indiana's community college system.
      return pick(rng, [
        'Sample Community College of Indiana',
        'Example State University',
        'Placeholder Technical Institute',
        'Testfield University',
        'Central Indiana Sample College',
      ]);
    case 'reason':
    case 'grounds':
      return pick(rng, SENTENCES.reason);
    case 'accommodations':
    case 'accessibility':
      return pick(rng, SENTENCES.accommodations);
    case 'description':
      return pick(rng, SENTENCES.description);
    case 'essay':
      return pick(rng, SENTENCES.essay);
    case 'financialNeed':
    case 'explanation':
      return pick(rng, SENTENCES.need);
    case 'purpose':
      if (field.type === 'textarea') return pick(rng, SENTENCES.purpose);
      break;
    case 'dietaryNotes':
      return pick(rng, ['Vegetarian', 'Gluten free', 'Nut allergy', 'No restrictions']);
    case 'setupNotes':
      return pick(rng, SENTENCES.generic);
    case 'notes':
    case 'message':
      return pick(rng, SENTENCES.generic);
    default:
      break;
  }

  switch (field.type) {
    case 'select':
      return field.options ? pick(rng, field.options) : '';
    case 'number':
      return randInt(rng, 1, 50);
    case 'date': {
      const d = new Date(submittedAt.getTime() + randInt(rng, 7, 90) * MS_PER_DAY);
      return isoDate(d);
    }
    case 'textarea':
      return pick(rng, SENTENCES.generic);
    case 'email':
      return person.email;
    case 'phone':
      return `(765) 555-01${String(randInt(rng, 0, 99)).padStart(2, '0')}`;
    case 'file':
      return null; // real metadata lives on the Attachment record
    default:
      return `${pick(rng, ['Sample', 'Example', 'Placeholder'])} ${randInt(rng, 10, 999)}`;
  }
}

/* ------------------------------------------------------------------ */
/* Attachments                                                         */
/* ------------------------------------------------------------------ */

const FILE_PROFILES: Record<string, { ext: string; contentType: string; min: number; max: number }[]> = {
  transcript: [{ ext: 'pdf', contentType: 'application/pdf', min: 120_000, max: 1_800_000 }],
  idUpload: [
    { ext: 'jpg', contentType: 'image/jpeg', min: 380_000, max: 3_600_000 },
    { ext: 'pdf', contentType: 'application/pdf', min: 90_000, max: 900_000 },
  ],
  photo: [{ ext: 'jpg', contentType: 'image/jpeg', min: 420_000, max: 4_200_000 }],
  documentation: [
    { ext: 'pdf', contentType: 'application/pdf', min: 100_000, max: 1_400_000 },
    { ext: 'jpg', contentType: 'image/jpeg', min: 300_000, max: 2_600_000 },
  ],
  incomeDoc: [{ ext: 'pdf', contentType: 'application/pdf', min: 150_000, max: 2_400_000 }],
  supportingDoc: [
    { ext: 'pdf', contentType: 'application/pdf', min: 110_000, max: 1_900_000 },
    { ext: 'docx', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', min: 22_000, max: 180_000 },
  ],
  recommendation: [
    { ext: 'docx', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', min: 24_000, max: 160_000 },
    { ext: 'pdf', contentType: 'application/pdf', min: 90_000, max: 700_000 },
  ],
  constitution: [
    { ext: 'docx', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', min: 28_000, max: 220_000 },
  ],
  registration: [
    { ext: 'pdf', contentType: 'application/pdf', min: 80_000, max: 600_000 },
    { ext: 'jpg', contentType: 'image/jpeg', min: 250_000, max: 2_100_000 },
  ],
  depositReceipt: [{ ext: 'pdf', contentType: 'application/pdf', min: 60_000, max: 420_000 }],
};

const DEFAULT_FILE_PROFILE = [
  { ext: 'pdf', contentType: 'application/pdf', min: 90_000, max: 1_200_000 },
];

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/* ------------------------------------------------------------------ */
/* Generation                                                          */
/* ------------------------------------------------------------------ */

export function generate(): MockDataset {
  const sites: Site[] = SITES.map((s) => ({ ...s }));

  const departments: Department[] = DEPARTMENTS.map((d) => ({
    id: `dept-${d.slug}`,
    siteId: d.siteId,
    name: d.name,
    slug: d.slug,
  }));

  const deptBySlug = new Map(DEPARTMENTS.map((d) => [d.slug, d]));

  const forms: Form[] = [];
  const fields: FormField[] = [];
  const fieldsByForm = new Map<string, FieldSpec[]>();

  // Stable creation dates, oldest forms first.
  const structureRng = mulberry32(BASE_SEED);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  FORMS.forEach((spec: FormSpec, index) => {
    const formId = `form-${spec.slug}`;
    const createdOffset = randInt(structureRng, 400, 1500);
    forms.push({
      id: formId,
      departmentId: `dept-${spec.departmentSlug}`,
      name: spec.name,
      slug: spec.slug,
      sitecoreItemId: `{${String(index + 1).padStart(8, '0')}-A1B2-4C3D-9E8F-BSU0FORM0001}`,
      sitecorePath: spec.sitecorePath,
      status: spec.status,
      createdAt: new Date(today.getTime() - createdOffset * MS_PER_DAY).toISOString(),
    });

    spec.fields.forEach((field, order) => {
      fields.push({
        id: `fld-${spec.slug}-${field.key}`,
        formId,
        key: field.key,
        label: field.label,
        type: field.type,
        sortOrder: order,
        options: field.options,
      });
    });
    fieldsByForm.set(formId, spec.fields);
  });

  const submissions: Submission[] = [];
  const attachments: Attachment[] = [];
  let attachmentCounter = 0;

  const startEpochDay = Math.floor(today.getTime() / MS_PER_DAY) - (HISTORY_DAYS - 1);

  for (let dayIndex = 0; dayIndex < HISTORY_DAYS; dayIndex += 1) {
    const epochDay = startEpochDay + dayIndex;
    const dayStart = new Date(epochDay * MS_PER_DAY);
    const month = dayStart.getMonth();
    const dow = dayStart.getDay();
    const daysAgo = HISTORY_DAYS - 1 - dayIndex;

    // Seeding per calendar day keeps each day's data stable forever, so rolling the
    // window forward adds new days without rewriting the history behind it.
    const rng = mulberry32((BASE_SEED ^ (epochDay * 2654435761)) >>> 0);

    let perDaySeq = 0;

    for (const spec of FORMS) {
      if (spec.archivedBeforeDays !== undefined && daysAgo < spec.archivedBeforeDays) {
        continue; // archived form: stopped receiving submissions
      }

      const dept = deptBySlug.get(spec.departmentSlug)!;
      const lambda = spec.baseRate * dept.seasonality[month] * DAY_OF_WEEK_FACTOR[dow];
      const count = poisson(rng, lambda);
      if (count === 0) continue;

      const formId = `form-${spec.slug}`;
      const specFields = fieldsByForm.get(formId)!;
      const unreadBase = UNREAD_PROPENSITY[spec.departmentSlug] ?? 0.25;

      for (let i = 0; i < count; i += 1) {
        perDaySeq += 1;
        const submissionId = `sub-${epochDay}-${String(perDaySeq).padStart(3, '0')}`;

        // Office hours skew: most submissions land between 08:00 and 20:00.
        const hour = randInt(rng, 7, 22);
        const submittedAt = new Date(
          dayStart.getTime() + hour * 3_600_000 + randInt(rng, 0, 59) * 60_000,
        );

        const person = makePerson(rng);
        const data: Record<string, unknown> = {};
        for (const field of specFields) {
          const value = valueFor(field, rng, person, submittedAt);
          if (value !== null) data[field.key] = value;
        }

        // Status: unread propensity per department, with older items more likely to
        // have been triaged. A stale unread item is still possible — that is the backlog.
        const recencyBoost = daysAgo < 45 ? 1.35 : daysAgo < 120 ? 1.0 : 0.55;
        let status: SubmissionStatus;
        if (chance(rng, Math.min(0.92, unreadBase * recencyBoost))) {
          status = 'new';
        } else if (daysAgo > 200 && chance(rng, 0.35)) {
          status = 'archived';
        } else {
          status = 'read';
        }

        submissions.push({
          id: submissionId,
          formId,
          submittedAt: submittedAt.toISOString(),
          status,
          data,
          sourceUrl: `https://${
            dept.siteId === 'site-athletics' ? 'athletics.bsu.edu' : 'bsu.edu'
          }/forms/${spec.slug}`,
        });

        // Attachments for file-typed fields.
        for (const field of specFields) {
          if (field.type !== 'file') continue;
          if (!chance(rng, 0.62)) continue;

          const profiles = FILE_PROFILES[field.key] ?? DEFAULT_FILE_PROFILE;
          const profile = pick(rng, profiles);
          attachmentCounter += 1;
          const base = `${slugify(field.key)}_${slugify(person.last)}-${slugify(person.first)}`;
          const filename = `${base}.${profile.ext}`;
          attachments.push({
            id: `att-${String(attachmentCounter).padStart(6, '0')}`,
            submissionId,
            fieldKey: field.key,
            filename,
            contentType: profile.contentType,
            sizeBytes: randInt(rng, profile.min, profile.max),
            blobKey: `submissions/${submissionId}/${field.key}/${filename}`,
          });
        }
      }
    }
  }

  submissions.sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));

  return {
    sites,
    departments,
    forms,
    fields,
    submissions,
    attachments,
    generatedAt: new Date().toISOString(),
  };
}
