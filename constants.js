export const defaultLimit = 5;
export const limitedDomainsKey = 'limited-domains';
export const limitsByDomainKey = 'limits-by-domain';
export const usageByDomainKey = 'usage-by-domain';
export const limitDateKey = 'limit-date';
export const blockSubredditsKey = 'block-subreddits';
export const blockAllRedditKey = 'block-all-reddit';
export const blockYTShortsKey = 'block-yt-shorts';
export const enableLockKey = 'enable-lock';
export const showOverlayKey = 'show-overlay';

/** @param {string} domain */
export function formatDomain(domain) {
  const [hostname] = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/');
  // Treat mobile sites (m.youtube.com) as the main site, but leave domains like m.com alone
  return hostname.replace(/^(?:(?:www|m|mobile)\.)+(?=[^.]+\.)/, '');
}

const words = [
  'llama',
  'racoon',
  'crocodile',
  'tiger',
  'anaconda',
  'heron',
  'cobra',
  'hyrax',
  'giraffe',
  'elephant',
  'hippopotamus',
  'rhinoceros',
  'tapir',
  'armadillo',
  'lamprey',
  'cayman',
  'axolotl',
  'sloth',
  'eagle',
  'possum',
  'dragonfly',
  'millipede',
  'dingo',
];
export function getRandomWords(number = 4) {
  const indices = new Set();

  const getRandomIndex = (currentDepth = 0) => {
    const index = Math.floor(Math.random() * words.length);
    if (!indices.has(index)) return index;
    if (currentDepth > 10) return index;
    return getRandomIndex(currentDepth + 1);
  };

  return Array.from({ length: number }, () => words[getRandomIndex()]).join(' ');
}
