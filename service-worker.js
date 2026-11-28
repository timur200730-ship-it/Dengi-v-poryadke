/* Деньги в порядке — Service Worker v2.0.0 */
const CACHE_NAME = 'dengi-v-poryadke-v2.0.0';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.svg',
  './icon-512.svg',
  './accelerator.html',
  './auth.html',
  './balance.html',
  './breakthrough.html',
  './certificate.html',
  './challenge.html',
  './dividends.html',
  './energy.html',
  './freedom.html',
  './guide1.html',
  './guide2.html',
  './guide3.html',
  './guide4.html',
  './guide5.html',
  './habit21.html',
  './html.html',
  './insights.html',
  './lesson1.html',
  './lesson2.html',
  './lesson3.html',
  './lesson4.html',
  './lesson5.html',
  './life-balance.html',
  './matrix.html',
  './networth.html',
  './profile.html',
  './psychology.html',
  './risk.html',
  './smart.html',
  './test1.html',
  './test2.html',
  './test3.html',
  './test4.html',
  './test5.html',
  './tracker.html',
  './visuals.html',
  './workbook1.html',
  './workbook2.html',
  './workbook3.html',
  './workbook4.html',
  './workbook5.html',
  './xray.html'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key =>
        (key.startsWith('dengi-v-poryadke-') || key.startsWith('dvp-shell-')) &&
        key !== CACHE_NAME
      )
      .map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);

      if (cached) return cached;

      try {
        const response = await fetch(request);
        if (response && response.ok) {
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        if (request.mode === 'navigate') {
          const fallback = await cache.match('./index.html');
          if (fallback) return fallback;
        }
        return new Response('Этот раздел пока недоступен офлайн. Подключитесь к интернету и откройте его один раз.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  // CDN-ресурсы кэшируются после первой успешной загрузки.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response && (response.ok || response.type === 'opaque')) {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      return new Response('Внешний ресурс не был сохранён для офлайн-режима.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
