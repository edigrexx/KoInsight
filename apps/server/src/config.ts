require('dotenv').config();

import path from 'path';

const BASE_PATH = __dirname;
const DATA_PATH = process.env.DATA_PATH || path.resolve(BASE_PATH, '../../../', 'data');
const MAX_FILE_SIZE_MB = Number(process.env.MAX_FILE_SIZE_MB) || 100;

const UPLOAD_DB_FILENAME = 'statistics.sqlite3';

const parseBool = (value: string | undefined, fallback: boolean): boolean => {
  if (value == null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

export const appConfig = {
  hostname: process.env.HOSTNAME || '127.0.0.1',
  port: Number(process.env.PORT ?? 3000),
  env: process.env.NODE_ENV,

  coversPath: path.resolve(DATA_PATH, 'covers'),

  covers: {
    // Automatically fetch missing covers after a sync/upload.
    autoFetch: parseBool(process.env.COVERS_AUTO_FETCH, true),
    // Optional Google Books API key. Google Books works without a key for
    // light usage, but a key raises rate limits and reliability.
    googleBooksApiKey: process.env.GOOGLE_BOOKS_API_KEY || undefined,
    // How many missing covers to fetch concurrently in the background job.
    autoFetchConcurrency: Number(process.env.COVERS_AUTO_FETCH_CONCURRENCY) || 3,
    // Days to wait before retrying a book whose cover could not be found.
    missRetryDays: Number(process.env.COVERS_MISS_RETRY_DAYS) || 14,
  },

  dataPath: DATA_PATH,

  webBuildPath: path.join(BASE_PATH, '../../web/dist'),

  upload: {
    filename: UPLOAD_DB_FILENAME,
    path: path.resolve(DATA_PATH, UPLOAD_DB_FILENAME),
    maxFileSizeMegaBytes: MAX_FILE_SIZE_MB,
  },

  db: {
    dev: path.resolve(DATA_PATH, 'dev.sqlite3'),
    prod: path.resolve(DATA_PATH, 'prod.sqlite3'),
  },
};
