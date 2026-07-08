import { Book, CoverSearchResult } from '@koinsight/common/types';
import { fetchFromAPI } from './api';

export function saveCover(bookId: Book['id'], url: string) {
  return fetchFromAPI(`open-library/cover`, 'POST', { bookId, url });
}

export function listCovers(searchTerm: string, limit: number = 6) {
  const params = new URLSearchParams({
    searchTerm,
    limit: String(limit),
  });

  return fetchFromAPI<CoverSearchResult[]>(`open-library/list-covers?${params.toString()}`);
}

/** Ask the server to auto-fetch a cover for a single book that has none yet. */
export function autoFetchCover(bookId: Book['id']) {
  return fetchFromAPI<{ status: string }>(`books/${bookId}/cover/auto`, 'POST');
}
