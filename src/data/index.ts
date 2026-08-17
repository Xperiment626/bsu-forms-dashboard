import 'server-only';

import { MockFormsRepository } from './mock/repository';
import { MockStorageAdapter } from './mock/storage';
import type { FormsRepository, StorageAdapter } from './repository';

/**
 * ============================================================================
 *  THE SWAP POINT
 * ============================================================================
 *
 * This module is the only place that decides where form data comes from.
 * Nothing above it — no route handler, no component — names an implementation.
 *
 * Today:   MockFormsRepository   (in-memory, deterministic, generated at boot)
 *          MockStorageAdapter    (HMAC-signed URLs to local placeholder files)
 *
 * Phase 2: PostgresFormsRepository  implementing the same FormsRepository interface
 *          AzureBlobStorageAdapter  implementing the same StorageAdapter interface
 *
 * The migration is expected to land the same six entities described in
 * src/data/types.ts, with Submission.data becoming a JSONB column. When that
 * happens, the change is confined to the two constructors below plus the new
 * implementation files.
 *
 * `server-only` is imported deliberately: if any client component ever imports
 * this module, the build fails rather than silently shipping the entire mock
 * dataset — and later, database credentials — to the browser.
 */

declare global {
  var __bsuFormsRepository: FormsRepository | undefined;
  var __bsuStorageAdapter: StorageAdapter | undefined;
}

/**
 * Held on globalThis so Next.js dev-mode hot reloading does not regenerate the
 * dataset on every edit — which would also discard any status changes made in the UI.
 */
function createRepository(): FormsRepository {
  if (!global.__bsuFormsRepository) {
    global.__bsuFormsRepository = new MockFormsRepository();
  }
  return global.__bsuFormsRepository;
}

function createStorage(): StorageAdapter {
  if (!global.__bsuStorageAdapter) {
    global.__bsuStorageAdapter = new MockStorageAdapter();
  }
  return global.__bsuStorageAdapter;
}

export const formsRepository: FormsRepository = createRepository();
export const storageAdapter: StorageAdapter = createStorage();

export type { FormsRepository, StorageAdapter } from './repository';
