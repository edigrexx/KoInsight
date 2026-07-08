export type CoverSource = 'openlibrary' | 'googlebooks';

/**
 * A single cover candidate returned by a cover search.
 * `thumbnailUrl` is used for the picker preview, `fullUrl` is downloaded when saved.
 */
export type CoverSearchResult = {
  source: CoverSource;
  /** Provider-specific id (OpenLibrary cover id, Google Books volume id, ...) */
  id: string;
  thumbnailUrl: string;
  fullUrl: string;
  title?: string;
  authors?: string;
};
