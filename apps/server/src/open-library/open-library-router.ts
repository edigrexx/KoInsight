import { NextFunction, Request, Response, Router } from 'express';
import { BooksRepository } from '../books/books-repository';
import { CoverAutoFetchService } from '../books/covers/cover-auto-fetch-service';
import { CoverSearchService, isAllowedCoverUrl } from '../books/covers/cover-search-service';
import { CoversService } from '../books/covers/covers-service';

const router = Router();

/**
 * Search covers across all providers (OpenLibrary + Google Books).
 * Returns an array of CoverSearchResult.
 */
router.get('/list-covers', async (req: Request, res: Response, next: NextFunction) => {
  const { searchTerm, limit } = req.query;

  if (!searchTerm || typeof searchTerm !== 'string') {
    res.status(400).send({ error: 'searchTerm is required' });
    return;
  }

  try {
    const covers = await CoverSearchService.search(searchTerm, Number(limit) || 6);
    res.send(covers);
  } catch (error) {
    res.status(500).send({ error: 'Error fetching covers' });
    next(error);
  }
});

/**
 * Save a chosen cover (by its image URL) for a book.
 */
router.post('/cover', async (req: Request, res: Response) => {
  const bookId = req.body.bookId ?? req.query.bookId;
  const url = req.body.url ?? req.query.url;

  if (!bookId || !url || typeof url !== 'string') {
    res.status(400).send({ error: 'bookId and url are required' });
    return;
  }

  if (!isAllowedCoverUrl(url)) {
    res.status(400).send({ error: 'Cover URL host is not allowed' });
    return;
  }

  const book = await BooksRepository.getById(Number(bookId));
  if (!book) {
    res.status(404).send({ error: 'Book not found' });
    return;
  }

  try {
    const buffer = await CoverSearchService.download(url);
    await CoversService.saveBuffer(book, buffer);
    res.send({ status: 'Cover updated' });
  } catch (error) {
    console.warn('Failed to save cover:', (error as Error).message);
    res.status(502).send({ error: 'Could not download the selected cover' });
  }
});

/**
 * Trigger a background sweep that fetches covers for all books missing one.
 */
router.post('/auto-fetch', async (_req: Request, res: Response) => {
  const result = await CoverAutoFetchService.fetchMissing();
  res.send(result);
});

export { router as openLibraryRouter };
