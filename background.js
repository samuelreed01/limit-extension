// import { limitDateKey, limitedDomainsKey, limitsByDomainKey, usageByDomainKey } from './constants.js';

const defaultLimit = 5;
const limitsByDomainKey = 'limits-by-domain';
const usageByDomainKey = 'usage-by-domain';
const limitDateKey = 'limit-date';
const blockSubredditsKey = 'block-subreddits';
const blockAllRedditKey = 'block-all-reddit';
const blockYTShortsKey = 'block-yt-shorts';
const enableLockKey = 'enable-lock';
const showOverlayKey = 'show-overlay';

/** @param {{ url: string, tabId: number, frameId: number }} details */
async function handleNavigation({ url, tabId, frameId }) {
  // Only the tab's own URL counts, not embedded content (frame 0 is the top-level page)
  if (frameId !== 0) return;

  const { pathname, hostname } = parseUrl(url);
  if (!hostname || !pathname) return;
  const stored = await browser.storage.local.get();

  // Reddit-specific checks
  if (stored[blockAllRedditKey] && checkIsReddit(hostname)) return blockLoad(tabId);
  if (stored[blockSubredditsKey] && checkIsReddit(hostname) && !checkIsRedditThread(hostname, pathname)) {
    return blockLoad(tabId);
  }
  // Check and block YouTube Shorts
  if (stored[blockYTShortsKey] && checkIsYTShorts(url)) return blockLoad(tabId);

  // Don't block homepages
  if (pathname === '/') return;

  /** @type {Record<string, number>} */
  const limitsByDomain = stored[limitsByDomainKey] || {};
  /** @type {Record<string, string[]>} */
  const usageByDomain = stored[usageByDomainKey] || {};
  /** @type {string} */
  const limitDate = stored[limitDateKey];
  if (limitDate !== new Date().toDateString()) {
    await browser.storage.local.set({
      [limitDateKey]: new Date().toDateString(),
      [usageByDomainKey]: { [hostname]: [pathname] },
    });
    return;
  }

  if (!limitsByDomain.hasOwnProperty(hostname)) return;

  const visitedUrls = usageByDomain[hostname] || [];
  if (visitedUrls.includes(pathname)) return;

  const limit = limitsByDomain[hostname] || defaultLimit;

  if (visitedUrls.length >= Number(limit)) {
    return blockLoad(tabId);
  }
  browser.browserAction.setBadgeText({ text: (visitedUrls.length + 1).toString() + '/' + limit.toString(), tabId });

  const newUsage = { ...usageByDomain, [hostname]: [...visitedUrls, pathname] };
  await browser.storage.local.set({ [usageByDomainKey]: newUsage });
}

async function updateListeners() {
  const stored = await browser.storage.local.get([
    limitsByDomainKey,
    blockAllRedditKey,
    blockSubredditsKey,
    blockYTShortsKey,
  ]);
  const domains = Object.keys(stored[limitsByDomainKey] || {});
  if (stored[blockAllRedditKey] || stored[blockSubredditsKey]) domains.push('reddit.com');
  if (stored[blockYTShortsKey]) domains.push('youtube.com');

  browser.webNavigation.onCommitted.removeListener(handleNavigation);
  browser.webNavigation.onHistoryStateUpdated.removeListener(handleNavigation);
  // Firefox throws if the filter is empty
  if (!domains.length) return;

  const filter = { url: domains.map(domain => ({ hostContains: domain })) };
  browser.webNavigation.onCommitted.addListener(handleNavigation, filter);
  browser.webNavigation.onHistoryStateUpdated.addListener(handleNavigation, filter);
}

updateListeners();

browser.storage.local.onChanged.addListener(changes => {
  if (
    changes[limitsByDomainKey] ||
    changes[blockAllRedditKey] ||
    changes[blockSubredditsKey] ||
    changes[blockYTShortsKey]
  )
    updateListeners();
});

/** @param {number} tabId */
function blockLoad(tabId) {
  browser.tabs.update(tabId, {
    url: browser.runtime.getURL('blocked/blocked.html'),
  });

  // prevent page load
  return { cancel: true };
}

/** @param {string} domain */
function formatDomain(domain) {
  const [hostname] = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/');
  // Treat mobile sites (m.youtube.com) as the main site, but leave domains like m.com alone
  return hostname.replace(/^(?:(?:www|m|mobile)\.)+(?=[^.]+\.)/, '');
}

/** @param {string} url */
function parseUrl(url) {
  let { pathname = '', hostname = '', search } = URL.parse(url) || {};
  hostname = formatDomain(hostname);

  // For YouTube can take different formats
  // /watch?v=abc
  // /watch/abc
  // /v/abc
  const isYouTube = hostname.startsWith('youtube');
  if (isYouTube) {
    const searchParams = new URLSearchParams(search);
    if (searchParams.has('v')) pathname = `/watch?v=${searchParams.get('v')}`;
  }

  return { hostname, pathname };
}

/**
 * @param {string} hostname
 * @param {string} pathname
 */
function checkIsRedditThread(hostname, pathname) {
  const isReddit = checkIsReddit(hostname);
  if (isReddit && pathname.includes('/comments')) return true;
  return false;
}

/**
 * @param {string} hostname
 */
function checkIsReddit(hostname) {
  return hostname.startsWith('reddit') || hostname.startsWith('old.reddit');
}

const shortsRegex = /^(?:https?:\/\/)?(?:(?:www|m)\.)?youtube\.com\/shorts(?:[\/?#]|$)/i;

/**
 * @param {string} url
 */
function checkIsYTShorts(url) {
  return url.match(shortsRegex);
}
