import { Book } from '@koinsight/common/types';
import { existsSync } from 'fs';
import { mkdir, readdir, rename, rm, stat, writeFile } from 'fs/promises';
import path from 'path';
import { appConfig } from '../../config';

/** Sidecar marker written when no cover could be found, to avoid re-querying every sync. */
const MISS_SUFFIX = '.miss';

export class CoversService {
  static async ensureDir(): Promise<void> {
    if (!existsSync(appConfig.coversPath)) {
      await mkdir(appConfig.coversPath, { recursive: true });
    }
  }

  /** Returns the path of the stored cover for a book, or null if none exists. */
  static async get(book: Book): Promise<string | null> {
    await CoversService.ensureDir();
    const files = await readdir(appConfig.coversPath);
    const file = files.find((f) => f.startsWith(book.md5) && !f.endsWith(MISS_SUFFIX));

    return file ? path.join(appConfig.coversPath, file) : null;
  }

  static async hasCover(book: Book): Promise<boolean> {
    return (await CoversService.get(book)) !== null;
  }

  static async deleteExisting(book: Book): Promise<void> {
    await CoversService.ensureDir();
    const files = await readdir(appConfig.coversPath);
    await Promise.all(
      files
        .filter((f) => f.startsWith(book.md5))
        .map((f) => rm(path.join(appConfig.coversPath, f), { force: true }))
    );
  }

  /** Persist a downloaded cover image for a book. */
  static async saveBuffer(book: Book, buffer: Buffer): Promise<void> {
    await CoversService.ensureDir();
    await CoversService.deleteExisting(book);
    await writeFile(path.join(appConfig.coversPath, `${book.md5}.jpg`), buffer);
  }

  static async upload(book: Book, file: Express.Multer.File): Promise<void> {
    await CoversService.ensureDir();
    const extension = path.extname(file.originalname) || '.jpg';
    const newPath = path.join(path.dirname(file.path), `${book.md5}${extension}`);
    await rename(file.path, newPath);
    // A freshly uploaded cover clears any previous "not found" marker.
    await CoversService.clearMiss(book);
  }

  // --- "not found" markers -------------------------------------------------

  static missPath(book: Book): string {
    return path.join(appConfig.coversPath, `${book.md5}${MISS_SUFFIX}`);
  }

  static async markMiss(book: Book): Promise<void> {
    await CoversService.ensureDir();
    await writeFile(CoversService.missPath(book), new Date().toISOString());
  }

  static async clearMiss(book: Book): Promise<void> {
    await rm(CoversService.missPath(book), { force: true });
  }

  /** True if the book was recently searched for with no result (skip re-querying). */
  static async isFreshMiss(book: Book): Promise<boolean> {
    try {
      const info = await stat(CoversService.missPath(book));
      const ageDays = (Date.now() - info.mtimeMs) / (1000 * 60 * 60 * 24);
      return ageDays < appConfig.covers.missRetryDays;
    } catch {
      return false;
    }
  }
}
