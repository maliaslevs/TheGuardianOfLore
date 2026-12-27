const PAGE = 5000;

// Every record matching `query` (null = all), fetched 5,000 at a time: the
// server refuses larger pages, and a refused request would look like "none".
export async function fetchAll(entity, query, sort) {
  const out = [];
  for (let skip = 0; ; skip += PAGE) {
    const page = query ? await entity.filter(query, sort, PAGE, skip) : await entity.list(sort, PAGE, skip);
    out.push(...page);
    if (page.length < PAGE) return out;
  }
}
