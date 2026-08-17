'use client';

import { useState } from 'react';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { ChakraProvider } from '@chakra-ui/react';
import { useServerInsertedHTML } from 'next/navigation';
import blokTheme, { toastOptions } from '@sitecore/blok-theme';

/**
 * Emotion needs its styles flushed into the server-rendered HTML, otherwise the
 * first paint is unstyled before hydration catches up.
 */
function EmotionRegistry({ children }: { children: React.ReactNode }) {
  const [cache] = useState(() => {
    const emotionCache = createCache({ key: 'bsu' });
    emotionCache.compat = true;
    return emotionCache;
  });

  useServerInsertedHTML(() => (
    <style
      data-emotion={`${cache.key} ${Object.keys(cache.inserted).join(' ')}`}
      dangerouslySetInnerHTML={{ __html: Object.values(cache.inserted).join(' ') }}
    />
  ));

  return <CacheProvider value={cache}>{children}</CacheProvider>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <EmotionRegistry>
      {/* Blok is Sitecore's own design system, so the app reads as native to the Portal. */}
      <ChakraProvider theme={blokTheme} toastOptions={toastOptions}>
        {children}
      </ChakraProvider>
    </EmotionRegistry>
  );
}
