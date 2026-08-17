import type { FieldType, FormStatus } from '../types';

/**
 * The hand-authored shape of the demo: sites, departments, and form definitions.
 *
 * This is content, not logic. It is written by hand rather than generated because the
 * plausibility of the form names, field sets and Sitecore paths is what makes the
 * dashboard read as real. Volumes and seasonality here drive generate.ts.
 */

export interface FieldSpec {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
}

export interface FormSpec {
  slug: string;
  name: string;
  departmentSlug: string;
  /** Deliberately of varying depth — this is what makes the content-tree grouping look messy. */
  sitecorePath: string;
  status: FormStatus;
  /** Mean submissions per day at seasonality 1.0, before weekday weighting. */
  baseRate: number;
  /** Archived forms stop receiving submissions this many days before today. */
  archivedBeforeDays?: number;
  fields: FieldSpec[];
}

export interface SiteSpec {
  id: string;
  name: string;
  hostname: string;
}

export interface DepartmentSpec {
  slug: string;
  name: string;
  siteId: string;
  /** Relative submission volume by calendar month, index 0 = January. */
  seasonality: number[];
}

export const SITES: SiteSpec[] = [
  { id: 'site-bsu', name: 'BSU Main Site', hostname: 'bsu.edu' },
  { id: 'site-athletics', name: 'BSU Athletics', hostname: 'athletics.bsu.edu' },
];

/**
 * Seasonality reflects an actual academic year: application deadlines in late autumn,
 * FAFSA in the new year, room selection in spring, move-in and enrollment checks in
 * August. Uniform noise would make every chart worthless, so the shape is the point.
 */
export const DEPARTMENTS: DepartmentSpec[] = [
  {
    slug: 'admissions',
    name: 'Admissions',
    siteId: 'site-bsu',
    //     Jan   Feb   Mar   Apr   May   Jun   Jul   Aug   Sep   Oct   Nov   Dec
    seasonality: [1.15, 0.8, 0.6, 0.5, 0.38, 0.28, 0.32, 0.55, 0.85, 1.0, 1.3, 1.35],
  },
  {
    slug: 'registrar',
    name: 'Registrar',
    siteId: 'site-bsu',
    seasonality: [1.2, 0.7, 0.65, 0.8, 1.25, 0.7, 0.78, 1.3, 0.9, 0.7, 0.8, 1.15],
  },
  {
    slug: 'financial-aid',
    name: 'Financial Aid',
    siteId: 'site-bsu',
    seasonality: [1.3, 1.35, 1.2, 1.1, 0.7, 0.55, 0.62, 1.0, 0.75, 0.6, 0.65, 0.8],
  },
  {
    slug: 'housing',
    name: 'Housing',
    siteId: 'site-bsu',
    seasonality: [0.5, 0.7, 1.35, 1.4, 0.9, 0.7, 1.12, 1.3, 0.6, 0.45, 0.4, 0.4],
  },
  {
    slug: 'student-life',
    name: 'Student Life',
    siteId: 'site-bsu',
    seasonality: [1.05, 0.8, 0.75, 0.7, 0.5, 0.42, 0.72, 1.4, 1.3, 0.85, 0.7, 0.55],
  },
  {
    slug: 'athletics',
    name: 'Athletics',
    siteId: 'site-athletics',
    seasonality: [0.6, 1.0, 1.05, 0.8, 0.6, 0.5, 0.72, 1.25, 1.3, 1.25, 1.1, 0.6],
  },
];

/* ------------------------------------------------------------------ */
/* Field presets                                                       */
/* ------------------------------------------------------------------ */

const f = {
  firstName: (): FieldSpec => ({ key: 'firstName', label: 'First name', type: 'text' }),
  lastName: (): FieldSpec => ({ key: 'lastName', label: 'Last name', type: 'text' }),
  email: (): FieldSpec => ({ key: 'email', label: 'Email address', type: 'email' }),
  phone: (): FieldSpec => ({ key: 'phone', label: 'Phone number', type: 'phone' }),
  studentId: (): FieldSpec => ({ key: 'studentId', label: 'Student ID', type: 'text' }),
  dob: (): FieldSpec => ({ key: 'dob', label: 'Date of birth', type: 'date' }),
  term: (): FieldSpec => ({
    key: 'term',
    label: 'Term',
    type: 'select',
    options: ['Fall 2026', 'Spring 2027', 'Summer 2027'],
  }),
  program: (): FieldSpec => ({
    key: 'program',
    label: 'Program of interest',
    type: 'select',
    // Weighted towards what Ball State is actually known for: Teachers College,
    // the College of Architecture and Planning, and the media/telecom programmes.
    options: [
      'Elementary Education',
      'Architecture',
      'Telecommunications',
      'Nursing',
      'Business Administration',
      'Computer Science',
      'Journalism',
      'Speech-Language Pathology',
      'Psychology',
      'Biology',
    ],
  }),
  message: (label = 'Message'): FieldSpec => ({ key: 'message', label, type: 'textarea' }),
  address: (): FieldSpec => ({ key: 'address', label: 'Mailing address', type: 'text' }),
  city: (): FieldSpec => ({ key: 'city', label: 'City', type: 'text' }),
  state: (): FieldSpec => ({ key: 'state', label: 'State', type: 'text' }),
  zip: (): FieldSpec => ({ key: 'zip', label: 'ZIP code', type: 'text' }),
};

/* ------------------------------------------------------------------ */
/* Forms                                                               */
/* ------------------------------------------------------------------ */

export const FORMS: FormSpec[] = [
  /* ---------------- Admissions ---------------- */
  {
    slug: 'request-information',
    name: 'Request Information',
    departmentSlug: 'admissions',
    sitecorePath: '/sitecore/content/BSU/Home/Forms/Request-Information',
    status: 'active',
    baseRate: 2.4,
    fields: [
      f.firstName(),
      f.lastName(),
      f.email(),
      f.phone(),
      f.program(),
      f.term(),
      {
        key: 'studentType',
        label: 'Student type',
        type: 'select',
        options: ['First-year', 'Transfer', 'Graduate', 'Returning adult'],
      },
      f.message('Anything you would like us to know?'),
    ],
  },
  {
    slug: 'campus-visit-registration',
    name: 'Campus Visit Registration',
    departmentSlug: 'admissions',
    sitecorePath: '/sitecore/content/BSU/Home/Admissions/Visit/Forms/Campus-Visit',
    status: 'active',
    baseRate: 1.1,
    fields: [
      f.firstName(),
      f.lastName(),
      f.email(),
      f.phone(),
      { key: 'visitDate', label: 'Preferred visit date', type: 'date' },
      { key: 'partySize', label: 'Number of guests', type: 'number' },
      {
        key: 'interests',
        label: 'Areas of interest',
        type: 'select',
        options: ['Academics', 'Residence halls', 'Athletics', 'Financial aid', 'Campus tour only'],
      },
      { key: 'accessibility', label: 'Accessibility accommodations', type: 'textarea' },
    ],
  },
  {
    slug: 'undergraduate-application-inquiry',
    name: 'Undergraduate Application Inquiry',
    departmentSlug: 'admissions',
    sitecorePath: '/sitecore/content/BSU/Home/Forms/Application-Inquiry',
    status: 'active',
    baseRate: 0.9,
    fields: [
      f.firstName(),
      f.lastName(),
      f.email(),
      f.term(),
      f.program(),
      { key: 'highSchool', label: 'High school', type: 'text' },
      { key: 'gradYear', label: 'Expected graduation year', type: 'number' },
      f.message('Question'),
    ],
  },
  {
    slug: 'transfer-credit-evaluation',
    name: 'Transfer Credit Evaluation',
    departmentSlug: 'admissions',
    sitecorePath: '/sitecore/content/BSU/Home/Admissions/Transfer/Forms/Credit-Evaluation',
    status: 'active',
    baseRate: 0.5,
    fields: [
      f.firstName(),
      f.lastName(),
      f.email(),
      f.studentId(),
      { key: 'priorInstitution', label: 'Previous institution', type: 'text' },
      { key: 'creditsEarned', label: 'Credits earned', type: 'number' },
      { key: 'transcript', label: 'Unofficial transcript', type: 'file' },
      { key: 'notes', label: 'Additional notes', type: 'textarea' },
    ],
  },

  /* ---------------- Registrar ---------------- */
  {
    slug: 'transcript-request',
    name: 'Transcript Request',
    departmentSlug: 'registrar',
    sitecorePath: '/sitecore/content/BSU/Home/Registrar/Forms/Transcript-Request',
    status: 'active',
    baseRate: 1.6,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      f.email(),
      {
        key: 'deliveryMethod',
        label: 'Delivery method',
        type: 'select',
        options: ['Electronic (PDF)', 'Mailed — standard', 'Mailed — express', 'Campus pickup'],
      },
      { key: 'recipientName', label: 'Recipient', type: 'text' },
      f.address(),
      { key: 'copies', label: 'Number of copies', type: 'number' },
      { key: 'idUpload', label: 'Photo ID', type: 'file' },
    ],
  },
  {
    slug: 'enrollment-verification',
    name: 'Enrollment Verification',
    departmentSlug: 'registrar',
    sitecorePath: '/sitecore/content/BSU/Home/Registrar/Forms/Enrollment-Verification',
    status: 'active',
    baseRate: 0.8,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      f.email(),
      f.term(),
      {
        key: 'purpose',
        label: 'Purpose',
        type: 'select',
        options: ['Insurance', 'Employer', 'Loan deferment', 'Scholarship provider', 'Other'],
      },
    ],
  },
  {
    slug: 'name-change-request',
    name: 'Name Change Request',
    departmentSlug: 'registrar',
    sitecorePath: '/sitecore/content/BSU/Home/Forms/Name-Change',
    status: 'active',
    baseRate: 0.25,
    fields: [
      { key: 'currentName', label: 'Current legal name', type: 'text' },
      { key: 'newName', label: 'New legal name', type: 'text' },
      f.studentId(),
      f.email(),
      { key: 'reason', label: 'Reason for change', type: 'textarea' },
      { key: 'documentation', label: 'Supporting documentation', type: 'file' },
    ],
  },
  {
    slug: 'withdrawal-request',
    name: 'Withdrawal Request',
    departmentSlug: 'registrar',
    sitecorePath: '/sitecore/content/BSU/Home/Registrar/Academic/Records/Forms/Withdrawal',
    status: 'active',
    baseRate: 0.2,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      f.email(),
      f.term(),
      {
        key: 'withdrawalType',
        label: 'Withdrawal type',
        type: 'select',
        options: ['Single course', 'Full term', 'Medical', 'Military'],
      },
      { key: 'reason', label: 'Reason', type: 'textarea' },
      {
        key: 'advisorMet',
        label: 'Met with academic advisor',
        type: 'select',
        options: ['Yes', 'No', 'Scheduled'],
      },
    ],
  },
  {
    slug: 'grade-appeal',
    name: 'Grade Appeal (legacy)',
    departmentSlug: 'registrar',
    sitecorePath: '/sitecore/content/BSU/Home/Forms/Legacy/Grade-Appeal',
    status: 'archived',
    baseRate: 0.18,
    archivedBeforeDays: 210,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      { key: 'course', label: 'Course code', type: 'text' },
      { key: 'instructor', label: 'Instructor', type: 'text' },
      { key: 'grounds', label: 'Grounds for appeal', type: 'textarea' },
    ],
  },

  /* ---------------- Financial Aid ---------------- */
  {
    slug: 'fafsa-appeal',
    name: 'FAFSA Appeal',
    departmentSlug: 'financial-aid',
    sitecorePath: '/sitecore/content/BSU/Home/Financial-Aid/Forms/FAFSA-Appeal',
    status: 'active',
    baseRate: 0.7,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      f.email(),
      f.phone(),
      {
        key: 'aidYear',
        label: 'Aid year',
        type: 'select',
        options: ['2026-2027', '2025-2026'],
      },
      {
        key: 'circumstance',
        label: 'Type of circumstance',
        type: 'select',
        options: [
          'Loss of employment',
          'Medical expenses',
          'Death in family',
          'Divorce or separation',
          'Other significant change',
        ],
      },
      { key: 'explanation', label: 'Explanation of circumstances', type: 'textarea' },
      { key: 'incomeDoc', label: 'Income documentation', type: 'file' },
      { key: 'supportingDoc', label: 'Supporting documentation', type: 'file' },
    ],
  },
  {
    slug: 'general-scholarship-application',
    name: 'General Scholarship Application',
    departmentSlug: 'financial-aid',
    sitecorePath: '/sitecore/content/BSU/Home/Financial-Aid/Scholarships/Forms/General-Application',
    status: 'active',
    baseRate: 0.9,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      f.email(),
      f.phone(),
      f.dob(),
      { key: 'gpa', label: 'Cumulative GPA', type: 'number' },
      { key: 'major', label: 'Declared major', type: 'text' },
      { key: 'creditsCompleted', label: 'Credits completed', type: 'number' },
      {
        key: 'enrollmentStatus',
        label: 'Enrollment status',
        type: 'select',
        options: ['Full-time', 'Part-time'],
      },
      { key: 'financialNeed', label: 'Statement of financial need', type: 'textarea' },
      { key: 'essay', label: 'Personal essay', type: 'textarea' },
      { key: 'transcript', label: 'Unofficial transcript', type: 'file' },
      { key: 'recommendation', label: 'Letter of recommendation', type: 'file' },
    ],
  },
  {
    slug: 'work-study-interest',
    name: 'Work-Study Interest',
    departmentSlug: 'financial-aid',
    sitecorePath: '/sitecore/content/BSU/Home/Forms/Work-Study-Interest',
    status: 'active',
    baseRate: 0.4,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      f.email(),
      {
        key: 'availability',
        label: 'Weekly availability',
        type: 'select',
        options: ['Under 10 hours', '10-15 hours', '15-20 hours'],
      },
    ],
  },

  /* ---------------- Housing ---------------- */
  {
    slug: 'housing-application',
    name: 'Housing Application',
    departmentSlug: 'housing',
    sitecorePath: '/sitecore/content/BSU/Home/Housing/Forms/Housing-Application',
    status: 'active',
    baseRate: 1.2,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      f.email(),
      f.phone(),
      f.dob(),
      f.term(),
      {
        key: 'hallPreference',
        label: 'Residence hall preference',
        type: 'select',
        options: [
          'Studebaker West',
          'DeHority Complex',
          'Kinghorn Hall',
          'Park Hall',
          'Noyer Complex',
          'No preference',
        ],
      },
      {
        key: 'roomType',
        label: 'Room type',
        type: 'select',
        options: ['Single', 'Double', 'Suite', 'Apartment'],
      },
      { key: 'roommateRequest', label: 'Requested roommate', type: 'text' },
      {
        key: 'quietHours',
        label: 'Quiet hours preference',
        type: 'select',
        options: ['Standard', 'Extended quiet', 'Social floor'],
      },
      {
        key: 'mealPlan',
        label: 'Meal plan',
        type: 'select',
        options: ['Cardinal Unlimited', 'Cardinal 14', 'Cardinal 10', 'Commuter'],
      },
      { key: 'accommodations', label: 'Accessibility accommodations', type: 'textarea' },
      { key: 'emergencyContact', label: 'Emergency contact', type: 'text' },
      { key: 'depositReceipt', label: 'Deposit receipt', type: 'file' },
    ],
  },
  {
    slug: 'maintenance-request',
    name: 'Residence Maintenance Request',
    departmentSlug: 'housing',
    sitecorePath: '/sitecore/content/BSU/Home/Housing/Forms/Maintenance-Request',
    status: 'active',
    baseRate: 1.0,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      {
        key: 'building',
        label: 'Building',
        type: 'select',
        options: ['Studebaker West', 'DeHority Complex', 'Kinghorn Hall', 'Park Hall', 'Noyer Complex'],
      },
      { key: 'roomNumber', label: 'Room number', type: 'text' },
      {
        key: 'issueType',
        label: 'Issue type',
        type: 'select',
        options: ['Plumbing', 'Heating', 'Electrical', 'Furniture', 'Pest', 'Lock or key', 'Other'],
      },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'photo', label: 'Photo of issue', type: 'file' },
    ],
  },
  {
    slug: 'meal-plan-change',
    name: 'Meal Plan Change',
    departmentSlug: 'housing',
    sitecorePath: '/sitecore/content/BSU/Home/Housing/Dining/Forms/Meal-Plan-Change',
    status: 'active',
    baseRate: 0.5,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      f.email(),
      {
        key: 'currentPlan',
        label: 'Current plan',
        type: 'select',
        options: ['Cardinal Unlimited', 'Cardinal 14', 'Cardinal 10', 'Commuter'],
      },
      {
        key: 'requestedPlan',
        label: 'Requested plan',
        type: 'select',
        options: ['Cardinal Unlimited', 'Cardinal 14', 'Cardinal 10', 'Commuter'],
      },
      { key: 'dietaryNotes', label: 'Dietary requirements', type: 'textarea' },
    ],
  },
  {
    slug: 'room-change-request',
    name: 'Room Change Request (legacy)',
    departmentSlug: 'housing',
    sitecorePath: '/sitecore/content/BSU/Home/Forms/Legacy/Room-Change',
    status: 'archived',
    baseRate: 0.22,
    archivedBeforeDays: 150,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      { key: 'currentRoom', label: 'Current room', type: 'text' },
      { key: 'reason', label: 'Reason for request', type: 'textarea' },
    ],
  },

  /* ---------------- Student Life ---------------- */
  {
    slug: 'parking-permit-application',
    name: 'Parking Permit Application',
    departmentSlug: 'student-life',
    sitecorePath: '/sitecore/content/BSU/Home/Student-Life/Parking/Forms/Permit-Application',
    status: 'active',
    baseRate: 1.3,
    fields: [
      f.firstName(),
      f.lastName(),
      f.studentId(),
      f.email(),
      {
        key: 'permitType',
        label: 'Permit type',
        type: 'select',
        options: ['Commuter', 'Resident', 'Evening only', 'Motorcycle'],
      },
      { key: 'vehicleMake', label: 'Vehicle make and model', type: 'text' },
      { key: 'plateNumber', label: 'License plate', type: 'text' },
      { key: 'plateState', label: 'Plate state', type: 'text' },
      { key: 'registration', label: 'Vehicle registration', type: 'file' },
    ],
  },
  {
    slug: 'student-organization-registration',
    name: 'Student Organization Registration',
    departmentSlug: 'student-life',
    sitecorePath: '/sitecore/content/BSU/Home/Student-Life/Forms/Organization-Registration',
    status: 'active',
    baseRate: 0.45,
    fields: [
      { key: 'orgName', label: 'Organization name', type: 'text' },
      { key: 'presidentName', label: 'President', type: 'text' },
      { key: 'presidentEmail', label: 'President email', type: 'email' },
      { key: 'advisorName', label: 'Faculty advisor', type: 'text' },
      { key: 'memberCount', label: 'Current members', type: 'number' },
      {
        key: 'category',
        label: 'Category',
        type: 'select',
        options: ['Academic', 'Cultural', 'Service', 'Recreational', 'Governance', 'Religious'],
      },
      { key: 'purpose', label: 'Statement of purpose', type: 'textarea' },
      { key: 'constitution', label: 'Constitution document', type: 'file' },
    ],
  },
  {
    slug: 'event-space-request',
    name: 'Event Space Request (legacy)',
    departmentSlug: 'student-life',
    sitecorePath: '/sitecore/content/BSU/Home/Forms/Legacy/Event-Space',
    status: 'archived',
    baseRate: 0.3,
    archivedBeforeDays: 180,
    fields: [
      { key: 'orgName', label: 'Organization', type: 'text' },
      { key: 'contactEmail', label: 'Contact email', type: 'email' },
      { key: 'eventDate', label: 'Event date', type: 'date' },
      { key: 'space', label: 'Requested space', type: 'text' },
      { key: 'attendance', label: 'Expected attendance', type: 'number' },
      { key: 'setupNotes', label: 'Setup notes', type: 'textarea' },
    ],
  },

  /* ---------------- Athletics (separate site) ---------------- */
  {
    slug: 'recruit-questionnaire',
    name: 'Athletics Recruit Questionnaire',
    departmentSlug: 'athletics',
    sitecorePath: '/sitecore/content/BSU-Athletics/Home/Forms/Recruit-Questionnaire',
    status: 'active',
    baseRate: 0.8,
    fields: [
      f.firstName(),
      f.lastName(),
      f.email(),
      f.phone(),
      f.dob(),
      {
        key: 'sport',
        label: 'Sport',
        type: 'select',
        // Ball State sponsors no varsity hockey — these are the MAC sports it fields.
        options: [
          'Football',
          'Basketball',
          'Volleyball',
          'Baseball',
          'Softball',
          'Soccer',
          'Track & Field',
          'Field Hockey',
          'Gymnastics',
        ],
      },
      { key: 'position', label: 'Position', type: 'text' },
      { key: 'heightInches', label: 'Height (inches)', type: 'number' },
      { key: 'weightLbs', label: 'Weight (lbs)', type: 'number' },
      { key: 'highSchool', label: 'High school', type: 'text' },
      { key: 'gradYear', label: 'Graduation year', type: 'number' },
      { key: 'gpa', label: 'GPA', type: 'number' },
      { key: 'highlightVideo', label: 'Highlight video link', type: 'text' },
      { key: 'transcript', label: 'Transcript', type: 'file' },
    ],
  },
  {
    slug: 'season-ticket-interest',
    name: 'Season Ticket Interest',
    departmentSlug: 'athletics',
    sitecorePath: '/sitecore/content/BSU-Athletics/Home/Tickets/Forms/Season-Ticket-Interest',
    status: 'active',
    baseRate: 0.6,
    fields: [
      f.firstName(),
      f.lastName(),
      f.email(),
      f.phone(),
      {
        key: 'sport',
        label: 'Sport',
        type: 'select',
        options: ['Football', 'Basketball', 'Volleyball', 'Baseball'],
      },
      { key: 'seats', label: 'Number of seats', type: 'number' },
      {
        key: 'alumniStatus',
        label: 'Alumni status',
        type: 'select',
        options: ['Alumni', 'Current student', 'Faculty or staff', 'Community member'],
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Synthetic value pools                                               */
/* ------------------------------------------------------------------ */

/**
 * All personal data is synthetic by construction:
 *   - emails use example.edu (IANA-reserved, can never route)
 *   - phone numbers use the 555-01xx range reserved for fiction
 *   - student IDs carry an explicit BSU-MOCK- prefix
 * Nobody looking at this dashboard should be unsure whether it is real.
 */
export const FIRST_NAMES = [
  'Avery', 'Jordan', 'Riley', 'Casey', 'Morgan', 'Quinn', 'Rowan', 'Emerson',
  'Skyler', 'Dakota', 'Reese', 'Finley', 'Harper', 'Sawyer', 'Elliot', 'Marlowe',
  'Tatum', 'Kendall', 'Blake', 'Devon', 'Alexis', 'Cameron', 'Peyton', 'Hayden',
  'Jaime', 'Lennox', 'Sasha', 'Toby', 'Noor', 'Amara', 'Diego', 'Priya',
];

export const LAST_NAMES = [
  'Sampleton', 'Testerly', 'Placeholder', 'Mockridge', 'Fixture', 'Dummond',
  'Examplewood', 'Stubbins', 'Loremfield', 'Ipsumly', 'Provisional', 'Notional',
  'Draftman', 'Sandbox', 'Trialsworth', 'Demoulin', 'Fabricant', 'Simmons-Test',
];

export const STREETS = [
  'Example Ave', 'Sample Street', 'Placeholder Road', 'Mockingbird Lane',
  'Fixture Drive', 'Testfield Way', 'Demo Circle',
];

/**
 * Ball State is in Muncie, Indiana, and draws most of its in-state enrolment from
 * central and eastern Indiana — so mailing addresses cluster there.
 */
export const CITIES = [
  { city: 'Muncie', state: 'IN', zip: '47304' },
  { city: 'Anderson', state: 'IN', zip: '46016' },
  { city: 'Indianapolis', state: 'IN', zip: '46204' },
  { city: 'Fishers', state: 'IN', zip: '46037' },
  { city: 'Carmel', state: 'IN', zip: '46032' },
  { city: 'Fort Wayne', state: 'IN', zip: '46802' },
  { city: 'Kokomo', state: 'IN', zip: '46901' },
  { city: 'Richmond', state: 'IN', zip: '47374' },
];

/** Fictional, but Indiana-shaped — Ball State's feeder schools are mostly in-state. */
export const HIGH_SCHOOLS = [
  'Delaware County Example High School',
  'Sample Township High',
  'Placeholder Central High',
  'Mockford Regional High School',
  'Testbrook Senior High',
  'Hoosier Valley Example High',
];
