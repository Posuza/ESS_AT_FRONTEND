const PAGE_LIMIT = 1000;

export async function loadAllPages<Item>(loadPage: (skip: number, limit: number) => Promise<Item[]>): Promise<Item[]> {
  const items: Item[] = [];
  let batch: Item[];

  do {
    batch = await loadPage(items.length, PAGE_LIMIT);
    items.push(...batch);
  } while (batch.length === PAGE_LIMIT);

  return items;
}
