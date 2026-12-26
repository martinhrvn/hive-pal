import { expect, Locator, Page } from '@playwright/test';

/** The Varroa tab of `/apiaries/:id`: a tile per hive and the alert settings. */
export class ApiaryVarroaTab {
  readonly page: Page;
  readonly overview: Locator;
  /** One tile per counted hive, the most urgent first. */
  readonly tiles: Locator;
  readonly settings: Locator;
  readonly thresholdPercentInput: Locator;
  readonly thresholdPerDayInput: Locator;
  readonly reminderInput: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.overview = card(page, 'Varroa overview');
    this.tiles = page.locator('[data-test="varroa-tile"]');
    this.settings = card(page, 'Varroa alerts');
    this.thresholdPercentInput = this.settings.getByLabel(
      'Infestation threshold (%)',
    );
    this.thresholdPerDayInput = this.settings.getByLabel(
      'Natural drop threshold (mites/day)',
    );
    this.reminderInput = this.settings.getByLabel(
      'Remind me to count after (days)',
    );
    this.saveButton = this.settings.getByRole('button', { name: 'Save' });
  }

  tile(hiveName: string): Locator {
    return this.tiles.filter({
      has: this.page.getByRole('link', { name: hiveName, exact: true }),
    });
  }

  async open() {
    await this.page.getByRole('tab', { name: 'Varroa' }).click();
    await expect(this.tiles.first()).toBeVisible();
  }

  /** Remind when a hive has had no count for `days`, and save. */
  async setReminder(days: number) {
    await this.reminderInput.fill(String(days));
    const saved = this.page.waitForResponse(
      res =>
        /\/api\/apiaries\/[^/?]+$/.test(res.url()) &&
        res.request().method() === 'PATCH',
    );
    await this.saveButton.click();
    expect((await saved).ok()).toBe(true);
  }
}

function card(page: Page, title: string): Locator {
  return page.locator('[data-slot="card"]').filter({
    has: page.locator('[data-slot="card-title"]', { hasText: title }),
  });
}
