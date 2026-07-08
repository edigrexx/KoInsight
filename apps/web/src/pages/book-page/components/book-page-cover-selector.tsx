import { Book, CoverSearchResult } from '@koinsight/common/types';
import { Badge, Box, Button, Flex, Image, Skeleton, Text, TextInput, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconSearch } from '@tabler/icons-react';
import { JSX, useEffect, useState } from 'react';
import { listCovers, saveCover } from '../../../api/open-library';

import style from './book-page-cover-selector.module.css';

type BookPageCoverSelectorProps = {
  book: Book;
  onSave?: () => void;
};

const SOURCE_LABELS: Record<CoverSearchResult['source'], string> = {
  openlibrary: 'Open Library',
  googlebooks: 'Google Books',
};

export function BookPageCoverSelector({
  book,
  onSave: onSaveCover,
}: BookPageCoverSelectorProps): JSX.Element {
  const [query, setQuery] = useState(`${book.title} ${book.authors}`.trim());
  const [results, setResults] = useState<CoverSearchResult[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loaded, setLoaded] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setQuery(`${book.title} ${book.authors}`.trim());
  }, [book]);

  const onSearch = async () => {
    setIsLoading(true);
    setResults(null);
    setLoaded([]);
    try {
      const covers = await listCovers(query || book.title);
      setResults(covers);
    } catch {
      notifications.show({
        title: 'Search failed',
        message: 'Unable to search for covers right now.',
        color: 'red',
        position: 'top-center',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const onSave = async (cover: CoverSearchResult) => {
    setIsSaving(true);
    try {
      await saveCover(book.id, cover.fullUrl);
      notifications.show({
        title: 'Cover saved',
        message: 'Cover saved successfully.',
        position: 'top-center',
      });
      onSaveCover?.();
    } catch {
      notifications.show({
        title: 'Error saving cover',
        message: `Unable to save cover for ${book.title}.`,
        color: 'red',
        position: 'top-center',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <Flex gap="sm" direction="row">
        <TextInput
          placeholder="Search query..."
          w={300}
          value={query}
          onKeyUp={(e) => (e.code === 'Enter' ? onSearch() : null)}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button
          color="violet"
          variant="filled"
          onClick={onSearch}
          leftSection={<IconSearch size={16} />}
          loading={isLoading}
        >
          Search
        </Button>
      </Flex>

      {results?.length === 0 && !isLoading && (
        <Text mt="lg" c="dimmed" size="sm">
          No covers found. Try simplifying the query to just the title, or the title and author.
        </Text>
      )}

      <Flex mt="lg" gap={16} direction="row" wrap="wrap">
        {results?.map((cover) => (
          <Box
            key={cover.fullUrl}
            onClick={() => !isSaving && onSave(cover)}
            style={{ cursor: 'pointer', position: 'relative' }}
          >
            <Skeleton visible={!loaded.includes(cover.fullUrl) || isSaving} height={250}>
              <Tooltip position="top" label="Click to save cover" withArrow>
                <Box pos="relative">
                  <Image
                    src={cover.thumbnailUrl}
                    h={250}
                    w={180}
                    fit="contain"
                    style={{ width: loaded.includes(cover.fullUrl) ? 'auto' : 150 }}
                    onLoad={() => setLoaded((prev) => [...prev, cover.fullUrl])}
                    onError={() => setLoaded((prev) => [...prev, cover.fullUrl])}
                    fallbackSrc="/book-placeholder-small.png"
                    className={style.Cover}
                  />
                  <Badge
                    size="xs"
                    variant="filled"
                    color="dark"
                    style={{ position: 'absolute', bottom: 6, left: 6, opacity: 0.85 }}
                  >
                    {SOURCE_LABELS[cover.source]}
                  </Badge>
                </Box>
              </Tooltip>
            </Skeleton>
          </Box>
        ))}
      </Flex>
    </>
  );
}
