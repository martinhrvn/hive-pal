import { Locator, Page } from '@playwright/test';

/** `/apiaries` — table of the user's apiaries each row links to the apiary. */
export class ApiaryListPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/apiaries');
  }

  row(name: string): Locator {
    return this.page.getByRole('row', { name: new RegExp(escapeRegExp(name)) });
  }

  /** The apiary name is a link stretched over the whole row. */
  detailsLink(name: string): Locator {
    return this.row(name).getByRole('link', { name });
  }

  async openDetails(name: string) {
    await this.detailsLink(name).click();
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
