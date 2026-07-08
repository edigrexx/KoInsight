import { Book } from '@koinsight/common/types';
import { appConfig } from '../../config';
import { BooksRepository } from '../books-repository';
import { CoverSearchService } from './cover-search-service';
import { CoversService } from './covers-service';

let backgroundRunActive = false;

export class CoverAutoFetchService {
  /**
   * Try to find and store a cover for a single book.
   * Returns true if a cover was saved.
   */
  static async fetchForBook(book: Book): Promise<boolean> {
    const best = await CoverSearchService.searchBest(book.title, book.authors);
    if (!best) {
      await CoversService.markMiss(book);
      return false;
    }

    try {
      const buffer = await CoverSearchService.download(best.fullUrl);
      await CoversService.saveBuffer(book, buffer);
      await CoversService.clearMiss(book);
      return true;
    } catch (error) {
      console.warn(`Auto cover download failed for "${book.title}":`, (error as Error).message);
      await CoversService.markMiss(book);
      return false;
    }
  }

  /**
   * Fetch a cover for a book on demand (used when a book page has no cover yet).
   * Skips books that already have a cover, and respects the "not found" cooldown
   * so repeatedly opening a coverless book does not hammer the providers.
   */
  static async fetchOnDemand(book: Book): Promise<boolean> {
    if (await CoversService.hasCover(book)) return true;
    if (await CoversService.isFreshMiss(book)) return false;
    return CoverAutoFetchService.fetchForBook(book);
  }

  /**
   * Background job: walk all books and fetch covers for those that are missing
   * one and are not in a recent "not found" cooldown. Runs with limited
   * concurrency and is a no-op if already running or disabled.
   */
  static async fetchMissing(): Promise<{ started: boolean }> {
    if (!appConfig.covers.autoFetch) return { started: false };
    if (backgroundRunActive) return { started: false };

    backgroundRunActive = true;
    // Fire and forget — callers should not await the whole sweep.
    void CoverAutoFetchService.runSweep().finally(() => {
      backgroundRunActive = false;
    });
    return { started: true };
  }

  private static async runSweep(): Promise<void> {
    try {
      const books = await BooksRepository.getAll();

      const pending: Book[] = [];
      for (const book of books) {
        if (await CoversService.hasCover(book)) continue;
        if (await CoversService.isFreshMiss(book)) continue;
        pending.push(book);
      }

      if (pending.length === 0) return;
      console.info(`[covers] Auto-fetching covers for ${pending.length} book(s)...`);

      const concurrency = Math.max(1, appConfig.covers.autoFetchConcurrency);
      let saved = 0;
      let index = 0;

      const worker = async () => {
        while (index < pending.length) {
          const book = pending[index++];
          try {
            if (await CoverAutoFetchService.fetchForBook(book)) saved++;
          } catch (error) {
            console.warn(`[covers] Failed for "${book.title}":`, (error as Error).message);
          }
        }
      };

      await Promise.all(Array.from({ length: concurrency }, worker));
      console.info(`[covers] Auto-fetch complete: ${saved}/${pending.length} cover(s) saved.`);
    } catch (error) {
      console.error('[covers] Auto-fetch sweep failed:', error);
    }
  }
}
