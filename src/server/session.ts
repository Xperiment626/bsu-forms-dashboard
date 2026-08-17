import 'server-only';

import type { DepartmentScope } from '@/data/types';

export interface Session {
  userId: string;
  userName: string;
  userEmail: string;
  organizationId: string;
  /** Which departments this session may read. Threaded into every repository call. */
  allowedDepartmentIds: DepartmentScope;
}

/**
 * ============================================================================
 *  POC ONLY — NOT PRODUCTION AUTH
 * ============================================================================
 *
 * This resolves a mock session and authorizes nothing.
 *
 * Why it cannot become production auth as written:
 *
 *   1. A Marketplace app is served from a publicly reachable URL. Sitecore loads it
 *      in an iframe, but nothing stops anyone else from loading it directly.
 *
 *   2. The Sitecore context (`application.context`, `host.user`) is resolved in the
 *      BROWSER, over postMessage, by client-side code. Any value the client sends to
 *      this server can therefore be forged. The postMessage handshake proves something
 *      to the iframe; it proves nothing to us.
 *
 *   3. So there is currently no server-side evidence of who is calling. That is
 *      acceptable only because every byte this app serves is synthetic.
 *
 * What production requires, before real submissions are connected:
 *
 *   - The full-stack authorization flow from the Marketplace SDK docs: obtain a real
 *     token and validate its signature, issuer, audience and expiry HERE, server-side.
 *   - Map the validated Sitecore organization + user onto a department list, and return
 *     it as `allowedDepartmentIds` instead of 'all'. Every repository method already
 *     takes that argument, so enforcement is a filter — not a rewrite.
 *   - An audit record for every submission read, every attachment download, and every
 *     spreadsheet export. These are FERPA-relevant student records, not analytics events.
 */
export async function requireSession(): Promise<Session> {
  return {
    userId: 'mock-user-001',
    userName: 'Demo Operator',
    userEmail: 'demo.operator@example.edu',
    organizationId: 'mock-org-bsu',
    // TODO(phase-2): derive from the validated token's claims.
    allowedDepartmentIds: 'all',
  };
}
