import { CoverSearchResult } from '@koinsight/common/types';
import { uniqBy } from 'ramda';
import { appConfig } from '../../config';

const OPEN_LIBRARY_API = 'https://openlibrary.org';
const OPEN_LIBRARY_COVERS_API = 'https://covers.openlibrary.org';
const GOOGLE_BOOKS_API = 'https://www.googleapis.com/books/v1/volumes';

// Hosts we are willing to download a cover from (SSRF guard for save-by-url).
const ALLOWED_COVER_HOSTS = [
  'covers.openlibrary.org',
  'books.google.com',
  'books.googleusercontent.com',
  'lh3.googleusercontent.com',
];

const FETCH_TIMEOUT_MS = 8000;

/**
 * KOReader titles are frequently derived from file names, e.g.
 * "War_and_Peace (z-lib.org).epub". Turn them into something searchable.
 */
export function cleanTitle(rawTitle: string): string {
  return (rawTitle || '')
    .replace(/\.(epub|mobi|azw3?|pdf|fb2|txt|djvu|cbz|cbr)$/i, '')
    .replace(/\((?:z-lib\.org|libgen[^)]*|www\.[^)]*)\)/gi, '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[_.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** First author only, cleaned up — improves match precision. */
export function cleanAuthor(rawAuthors: string): string {
  return (rawAuthors || '')
    .split(/[,;&]|\band\b/i)[0]
    .replace(/\s+/g, ' ')
    .trim();
}

function withTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

export function isAllowedCoverUrl(url: string): boolean {
  try {
    const { hostname, protocol } = new URL(url);
    return protocol === 'https:' && ALLOWED_COVER_HOSTS.includes(hostname);
  } catch {
    return false;
  }
}

type OpenLibraryDoc = {
  key: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  cover_edition_key?: string;
};

async function searchOpenLibrary(
  title: string,
  author: string,
  limit: number
): Promise<CoverSearchResult[]> {
  const params = new URLSearchParams({
    limit: String(Math.max(limit, 5)),
    fields: 'key,title,author_name,cover_i,cover_edition_key',
  });
  if (author) {
    // Structured search (auto-fetch): precise title/author matching.
    params.set('title', title);
    params.set('author', author);
  } else {
    // Free-text search (manual picker): general index matches title+author tokens.
    params.set('q', title);
  }

  const response = await withTimeout(`${OPEN_LIBRARY_API}/search.json?${params}`);
  if (!response.ok) return [];

  const data = (await response.json()) as { docs?: OpenLibraryDoc[] };
  const results: CoverSearchResult[] = [];

  for (const doc of data.docs ?? []) {
    const authors = doc.author_name?.join(', ');
    if (doc.cover_i) {
      results.push({
        source: 'openlibrary',
        id: `id:${doc.cover_i}`,
        thumbnailUrl: `${OPEN_LIBRARY_COVERS_API}/b/id/${doc.cover_i}-M.jpg`,
        fullUrl: `${OPEN_LIBRARY_COVERS_API}/b/id/${doc.cover_i}-L.jpg`,
        title: doc.title,
        authors,
      });
    } else if (doc.cover_edition_key) {
      // Fall back to the cover by edition OLID (avoids N+1 editions.json calls).
      const olid = doc.cover_edition_key;
      results.push({
        source: 'openlibrary',
        id: `olid:${olid}`,
        thumbnailUrl: `${OPEN_LIBRARY_COVERS_API}/b/olid/${olid}-M.jpg`,
        fullUrl: `${OPEN_LIBRARY_COVERS_API}/b/olid/${olid}-L.jpg`,
        title: doc.title,
        authors,
      });
    }
  }

  return results;
}

type GoogleVolume = {
  id: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    imageLinks?: { thumbnail?: string; smallThumbnail?: string };
  };
};

async function searchGoogleBooks(
  title: string,
  author: string,
  limit: number
): Promise<CoverSearchResult[]> {
  // Structured (auto-fetch) uses field-scoped operators; free-text uses a plain query.
  const q = author ? `intitle:${title} inauthor:${author}` : title;

  const params = new URLSearchParams({
    q,
    maxResults: String(Math.min(Math.max(limit, 5), 20)),
    country: 'US',
    printType: 'books',
  });
  if (appConfig.covers.googleBooksApiKey) {
    params.set('key', appConfig.covers.googleBooksApiKey);
  }

  const response = await withTimeout(`${GOOGLE_BOOKS_API}?${params}`);
  if (!response.ok) return [];

  const data = (await response.json()) as { items?: GoogleVolume[] };
  const results: CoverSearchResult[] = [];

  for (const item of data.items ?? []) {
    const links = item.volumeInfo?.imageLinks;
    const thumb = links?.thumbnail || links?.smallThumbnail;
    if (!thumb) continue;

    // Google serves cover images over http and via books.google.com; normalise
    // to https and request a larger rendering for the saved cover.
    const httpsThumb = thumb.replace(/^http:/, 'https:');
    const full = httpsThumb.replace(/([?&])zoom=\d/, '$1zoom=1');

    results.push({
      source: 'googlebooks',
      id: `vol:${item.id}`,
      thumbnailUrl: httpsThumb,
      fullUrl: full,
      title: item.volumeInfo?.title,
      authors: item.volumeInfo?.authors?.join(', '),
    });
  }

  return results;
}

export class CoverSearchService {
  /**
   * Search all providers using a single free-text query (the manual picker).
   * The whole query is treated as a title; providers tolerate trailing author
   * words well enough for interactive search.
   */
  static async search(rawQuery: string, limit = 6): Promise<CoverSearchResult[]> {
    return CoverSearchService.aggregate(cleanTitle(rawQuery), '', limit);
  }

  /** Best single candidate for a book (used by the auto-fetch flow). */
  static async searchBest(title: string, authors: string): Promise<CoverSearchResult | null> {
    const results = await CoverSearchService.aggregate(cleanTitle(title), cleanAuthor(authors), 4);
    return results[0] ?? null;
  }

  /**
   * Query all providers in parallel and interleave their results so both
   * sources are represented, then de-duplicate by image URL.
   */
  private static async aggregate(
    title: string,
    author: string,
    limit: number
  ): Promise<CoverSearchResult[]> {
    if (!title) return [];

    const [openLibrary, google] = await Promise.all([
      searchOpenLibrary(title, author, limit).catch((e) => {
        console.warn('OpenLibrary cover search failed:', e?.message ?? e);
        return [] as CoverSearchResult[];
      }),
      searchGoogleBooks(title, author, limit).catch((e) => {
        console.warn('Google Books cover search failed:', e?.message ?? e);
        return [] as CoverSearchResult[];
      }),
    ]);

    // Interleave the two sources for a balanced list.
    const interleaved: CoverSearchResult[] = [];
    for (let i = 0; i < Math.max(openLibrary.length, google.length); i++) {
      if (openLibrary[i]) interleaved.push(openLibrary[i]);
      if (google[i]) interleaved.push(google[i]);
    }

    return uniqBy((r) => r.fullUrl, interleaved).slice(0, limit);
  }

  /** Download a cover image, validating host and content type. Returns a JPEG-ish buffer. */
  static async download(url: string): Promise<Buffer> {
    if (!isAllowedCoverUrl(url)) {
      throw new Error(`Refusing to download cover from disallowed host: ${url}`);
    }

    const response = await withTimeout(url);
    if (!response.ok) {
      throw new Error(`Cover download failed with status ${response.status}`);
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.startsWith('image/')) {
      throw new Error(`Cover download returned non-image content type: ${contentType}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    // OpenLibrary returns a tiny 1x1 placeholder for missing covers.
    if (buffer.byteLength < 1024) {
      throw new Error('Cover download returned an empty/placeholder image');
    }
    return buffer;
  }
}
