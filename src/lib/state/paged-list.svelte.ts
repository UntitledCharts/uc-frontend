import type { Paged } from "$lib/data/index.js";

// a paged list a page loads by itself, page counts from 1 to bind straight to the pager
export class PagedList<T> {
  items = $state<T[]>([]);
  pageCount = $state(0);
  page = $state(1);
  loading = $state(true);
  failed = $state(false);
  #load: (page: number) => Promise<Paged<T> | null>;
  #token = 0;

  constructor(load: (page: number) => Promise<Paged<T> | null>) {
    this.#load = load;
  }

  fetch = async (): Promise<void> => {
    const mine = ++this.#token;
    this.loading = true;
    const result = await this.#load(this.page - 1);
    if (mine !== this.#token) return;
    this.failed = !result;
    this.items = result?.data ?? [];
    this.pageCount = result?.pageCount ?? 0;
    this.loading = false;
  };
}
