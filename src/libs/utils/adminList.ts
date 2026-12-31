import { T } from "../types/common.js";
import { readPaging } from "./pagination.js";
import { readSearch } from "./searchText.js";

//* The address of every admin list with a search: reading it, and building every link from it

export const DEFAULT_SORT = "newest";

//* What a list is showing. undefined: not filtered. The names are the ones in the address
export interface AdminListQuery {
  search?: string;
  status?: string;
  sort?: string; // only lists with a sort dropdown
  page: number;
}

//* One dropdown above a list. name: the one in the address
export interface ListFilter {
  name: string;
  label: string;
  choices: { value: string; name: string }[];
}

//!----- findChoice -----//
//* Only a known value gets through, never the raw value from the address
export const findChoice = <V extends string>(
  choices: V[],
  value: unknown,
): V | undefined => choices.find((choice) => choice === value);

//!----- readStatusListQuery -----//
//* For a list with a search and a status filter. Unknown values are ignored
export const readStatusListQuery = (
  raw: T,
  { choices }: ListFilter,
): AdminListQuery => ({
  search: readSearch(raw.search) || undefined,
  status: findChoice(
    choices.map(({ value }) => value),
    raw.status,
  ),
  page: readPaging(raw).page,
});

//!----- toQueryText -----//
//* "status=ACTIVE&page=2"; only values that are in use
const toQueryText = ({ sort, page, ...filters }: AdminListQuery): string => {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters))
    if (value) params.set(name, value);
  if (sort && sort !== DEFAULT_SORT) params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return params.toString();
};

//!----- buildUrl -----//
export const buildUrl = (path: string, query: AdminListQuery): string => {
  const text = toQueryText(query);
  return `${path}${text && `?${text}`}`;
};

//!----- buildUrlWithBack -----//
//* Link from a list to a page. "back" is the list to return to
export const buildUrlWithBack = (
  path: string,
  query: AdminListQuery,
): string => {
  const back = toQueryText(query);
  return `${path}${back && `?${new URLSearchParams({ back })}`}`;
};

//!----- parseBack -----//
//* The values of "back"; read them like the address of a list, so they can only lead to a list
export const parseBack = (back: unknown): T =>
  Object.fromEntries(new URLSearchParams(typeof back === "string" ? back : ""));

//!----- toListLinks -----//
//* Every link keeps the search, the filters and the sort; "cleared" keeps only the sort
export const toListLinks = (path: string, query: AdminListQuery) => ({
  page: (page: number) => buildUrl(path, { ...query, page }),
  cleared: buildUrl(path, { sort: query.sort, page: 1 }),
});

//!----- hasFilters -----//
//* A search or a filter; the sort is none
export const hasFilters = ({
  sort: _sort,
  page: _page,
  ...filters
}: AdminListQuery): boolean => Object.values(filters).some(Boolean);
