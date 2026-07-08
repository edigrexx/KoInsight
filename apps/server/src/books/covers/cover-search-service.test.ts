import { cleanAuthor, cleanTitle, isAllowedCoverUrl } from './cover-search-service';

describe('cleanTitle', () => {
  it('strips common ebook file extensions', () => {
    expect(cleanTitle('The Hobbit.epub')).toBe('The Hobbit');
    expect(cleanTitle('book.azw3')).toBe('book');
    expect(cleanTitle('doc.pdf')).toBe('doc');
  });

  it('replaces underscores and dots with spaces', () => {
    expect(cleanTitle('War_and_Peace')).toBe('War and Peace');
    expect(cleanTitle('War.and.Peace.epub')).toBe('War and Peace');
  });

  it('removes library markers and bracketed noise', () => {
    expect(cleanTitle('War_and_Peace (z-lib.org).epub')).toBe('War and Peace');
    expect(cleanTitle('Title [Retail] [v2]')).toBe('Title');
  });

  it('collapses whitespace and trims', () => {
    expect(cleanTitle('  The   Hobbit  ')).toBe('The Hobbit');
  });

  it('preserves non-latin titles', () => {
    expect(cleanTitle('Война_и_мир.epub')).toBe('Война и мир');
  });
});

describe('cleanAuthor', () => {
  it('keeps only the first author', () => {
    expect(cleanAuthor('Leo Tolstoy, Someone Else')).toBe('Leo Tolstoy');
    expect(cleanAuthor('Terry Pratchett & Neil Gaiman')).toBe('Terry Pratchett');
    expect(cleanAuthor('A and B')).toBe('A');
  });
});

describe('isAllowedCoverUrl', () => {
  it('allows known https cover hosts', () => {
    expect(isAllowedCoverUrl('https://covers.openlibrary.org/b/id/1-L.jpg')).toBe(true);
    expect(isAllowedCoverUrl('https://books.google.com/books/content?id=x')).toBe(true);
  });

  it('rejects unknown hosts and non-https', () => {
    expect(isAllowedCoverUrl('https://evil.example.com/x.jpg')).toBe(false);
    expect(isAllowedCoverUrl('http://covers.openlibrary.org/b/id/1-L.jpg')).toBe(false);
    expect(isAllowedCoverUrl('not-a-url')).toBe(false);
  });
});
