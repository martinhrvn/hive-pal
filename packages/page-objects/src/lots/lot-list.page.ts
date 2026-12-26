import { expect, Locator, Page } from '@playwright/test';
import { AppSidebar } from '../shell';

/** `/harvests/lots`: the lots table, "New lot" and the lot settings. */
export class LotListPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly rows: Locator;
  readonly newLotButton: Locator;
  readonly settingsButton: Locator;
  readonly settingsDialog: Locator;
  readonly patternInput: Locator;
  readonly producerNameInput: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Lots', level: 1 });
    this.rows = page.getByRole('table').locator('tbody tr');
    this.newLotButton = page.getByRole('button', { name: 'New lot' });
    this.settingsButton = page.getByRole('button', { name: 'Lot settings' });
    this.settingsDialog = page.getByRole('dialog', { name: 'Lot settings' });
    this.patternInput = this.settingsDialog.getByLabel('Lot number pattern');
    this.producerNameInput = this.settingsDialog.getByLabel('Producer name');
  }

  /** Navigate the way a user would: through the sidebar. */
  async openFromSidebar() {
    await new AppSidebar(this.page).open('Lots');
    await expect(this.heading).toBeVisible();
  }

  async openSettings() {
    await this.settingsButton.click();
    await expect(this.settingsDialog).toBeVisible();
  }

  async saveSettings() {
    await this.settingsDialog.getByRole('button', { name: 'Save' }).click();
    await expect(this.settingsDialog).toBeHidden();
  }

  async openLot(number: string) {
    await this.rows.getByRole('link', { name: number, exact: true }).click();
    await expect(this.page).toHaveURL(/\/harvests\/lots\/[0-9a-f-]{36}$/);
  }
}
