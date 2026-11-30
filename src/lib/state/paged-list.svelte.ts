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
    // a delete can empty the last page, so it moves back to the new last one
    const last = Math.max(result?.pageCount ?? 1, 1);
    if (result && !result.data.length && this.page > last) {
      this.page = last;
      return this.fetch();
    }
    this.failed = !result;
    this.items = result?.data ?? [];
    this.pageCount = result?.pageCount ?? 0;
    this.loading = false;
  };
}
