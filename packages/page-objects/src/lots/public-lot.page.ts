import { Locator, Page } from '@playwright/test';

/** `/lot/:token`: what someone sees after scanning the QR code on a jar. */
export class PublicLotPage {
  readonly page: Page;
  readonly heading: Locator;
  /** The lot itself: honey type, dates, producer. */
  readonly lotCard: Locator;
  /** One card per harvest in the lot. */
  readonly harvestCards: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: /^Honey lot /, level: 1 });
    this.lotCard = page
      .locator('[data-slot="card"]')
      .filter({ has: this.heading });
    this.harvestCards = page.locator('[data-slot="card"]').filter({
      has: page.getByRole('heading', { name: /^Harvest of /, level: 2 }),
    });
  }
}
