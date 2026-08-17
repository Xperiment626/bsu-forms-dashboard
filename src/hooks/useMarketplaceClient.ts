'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ClientSDK } from '@sitecore-marketplace-sdk/client';
import type { ApplicationContext, UserInfo } from '@sitecore-marketplace-sdk/client';

/**
 * The SDK client is held at module scope, NOT in useState.
 *
 * React 18 strict mode double-invokes effects in development. Initializing the SDK
 * twice starts two postMessage handshakes against the same parent window, and the
 * second one confuses the first — the symptom is a client that resolves but whose
 * queries never return. Keeping the instance (and the in-flight promise) outside the
 * component tree makes initialization idempotent no matter how often effects run.
 */
let clientInstance: ClientSDK | null = null;
let clientPromise: Promise<ClientSDK> | null = null;

const INIT_TIMEOUT_MS = 4000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const noopSubscribe = () => () => {};

/**
 * True when the app is not embedded — i.e. someone opened localhost:3000 directly.
 * There is no parent window to hand us Sitecore context, so the handshake can never
 * complete and we should not spend three timeouts discovering that.
 *
 * Read through useSyncExternalStore because this is browser-only state: reading it
 * during render would break SSR and hydration, while reading it in an effect would
 * mean a synchronous setState and an extra render pass before paint.
 */
export function useIsStandaloneBrowserTab(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => window.parent === window,
    () => false, // on the server, assume embedded
  );
}

async function getMarketplaceClient(): Promise<ClientSDK> {
  if (clientInstance) return clientInstance;

  if (!clientPromise) {
    clientPromise = (async () => {
      let lastError: unknown;

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
        try {
          const client = await ClientSDK.init({
            target: window.parent,
            timeout: INIT_TIMEOUT_MS,
          });
          clientInstance = client;
          return client;
        } catch (error) {
          lastError = error;
          if (attempt < MAX_ATTEMPTS) await sleep(RETRY_DELAY_MS);
        }
      }

      clientPromise = null; // allow a later retry
      throw lastError instanceof Error
        ? lastError
        : new Error('Could not connect to the Sitecore host.');
    })();
  }

  return clientPromise;
}

type Connection =
  | { phase: 'connecting' }
  | {
      phase: 'ready';
      client: ClientSDK;
      appContext: ApplicationContext | null;
      user: UserInfo | null;
    }
  | { phase: 'failed'; error: Error };

export interface MarketplaceContext {
  client: ClientSDK | null;
  isInitialized: boolean;
  isLoading: boolean;
  error: Error | null;
  /**
   * True when running outside the Sitecore shell. The UI stays fully usable —
   * only the Sitecore-supplied context is substituted.
   */
  isDevMode: boolean;
  appContext: ApplicationContext | null;
  user: UserInfo | null;
  retry: () => void;
}

const DEV_USER: UserInfo = {
  id: 'dev-local',
  name: 'Local Developer',
  email: 'developer@example.edu',
};

export function useMarketplaceClient(): MarketplaceContext {
  const isStandalone = useIsStandaloneBrowserTab();
  const [attempt, setAttempt] = useState(0);
  const [connection, setConnection] = useState<Connection>({ phase: 'connecting' });
  const cancelled = useRef(false);

  useEffect(() => {
    // Nothing to connect to in a bare browser tab — skip straight to dev mode,
    // which is derived below rather than assigned here.
    if (isStandalone) return;

    cancelled.current = false;

    (async () => {
      try {
        const sdk = await getMarketplaceClient();
        if (cancelled.current) return;

        const [contextResult, userResult] = await Promise.allSettled([
          sdk.query('application.context'),
          sdk.query('host.user'),
        ]);
        if (cancelled.current) return;

        setConnection({
          phase: 'ready',
          client: sdk,
          appContext:
            contextResult.status === 'fulfilled' ? (contextResult.value.data ?? null) : null,
          user: userResult.status === 'fulfilled' ? (userResult.value.data ?? null) : null,
        });
      } catch (err) {
        if (cancelled.current) return;
        // Embedded somewhere that is not Sitecore, or the host never answered.
        // Degrade to dev mode rather than showing a dead screen.
        setConnection({
          phase: 'failed',
          error: err instanceof Error ? err : new Error('SDK initialization failed'),
        });
      }
    })();

    return () => {
      cancelled.current = true;
    };
  }, [attempt, isStandalone]);

  const retry = useCallback(() => {
    clientPromise = null;
    setConnection({ phase: 'connecting' });
    setAttempt((n) => n + 1);
  }, []);

  const isDevMode = isStandalone || connection.phase === 'failed';

  return {
    client: connection.phase === 'ready' ? connection.client : null,
    isInitialized: connection.phase === 'ready',
    isLoading: !isStandalone && connection.phase === 'connecting',
    error: connection.phase === 'failed' ? connection.error : null,
    isDevMode,
    appContext: connection.phase === 'ready' ? connection.appContext : null,
    user: connection.phase === 'ready' ? connection.user : isDevMode ? DEV_USER : null,
    retry,
  };
}
