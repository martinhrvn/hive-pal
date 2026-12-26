import { expect, Locator, Page } from '@playwright/test';
import { AppSidebar } from '../shell';

/**
 * The Inspections tab of Bulk Add (`/actions/bulk`): one row per hive, one
 * column per observation. Column names are the headers, e.g. "Strength". On
 * phones each hive is a card instead of a row.
 */
export class BulkInspectionSheet {
  readonly page: Page;
  readonly inspectionsTab: Locator;
  readonly table: Locator;
  readonly rows: Locator;
  readonly hivePicker: Locator;
  readonly temperatureInput: Locator;
  readonly weatherConditions: Locator;
  readonly columnsButton: Locator;
  readonly columnsMenu: Locator;
  /** "Filled in: 2 of 6 hives" */
  readonly progress: Locator;
  readonly saveButton: Locator;
  /** "Saved" links, one per row that became an inspection. */
  readonly savedLinks: Locator;

  constructor(page: Page) {
    this.page = page;
    this.inspectionsTab = page.getByRole('tab', { name: 'Inspections' });
    this.table = page.getByRole('table');
    this.rows = this.table.locator('tbody tr');
    this.hivePicker = page
      .getByRole('tabpanel')
      .locator('aside section')
      .filter({ has: page.getByRole('checkbox') });
    this.weatherConditions = page
      .getByRole('tabpanel')
      .getByRole('group')
      .filter({ has: page.getByRole('button', { name: 'Sunny' }) });
    this.temperatureInput = page
      .getByRole('tabpanel')
      .locator('div:has(> fieldset) input[data-slot="input"]');
    this.columnsButton = page.getByRole('button', { name: 'Columns' });
    this.columnsMenu = page.getByRole('menu');
    this.progress = page.getByText(/^Filled in: /);
    this.saveButton = page.getByRole('button', {
      name: /^(Save \d+ inspections?|Save inspections)$/,
    });
    this.savedLinks = this.rows.getByRole('link', { name: 'Saved' });
  }

  async openFromSidebar() {
    await new AppSidebar(this.page).open('Bulk Add');
    await expect(this.inspectionsTab).toBeVisible();
  }

  async openTab() {
    await this.inspectionsTab.click();
    await expect(this.entry()).toBeVisible();
  }

  /** A hive's row, or its card on phones. Without a name: the first one. */
  entry(hiveName?: string): Locator {
    const strength = this.page.getByRole('textbox', {
      name: hiveName ? `${hiveName}: Strength` : /: Strength$/,
      exact: true,
    });
    return this.rows
      .or(this.page.getByRole('tabpanel').getByRole('region'))
      .filter({ has: strength })
      .first();
  }

  columnHeader(name: string): Locator {
    return this.table.getByRole('columnheader', { name, exact: true });
  }

  /** A text or number cell. */
  cell(hiveName: string, column: string): Locator {
    return this.page.getByRole('textbox', {
      name: `${hiveName}: ${column}`,
      exact: true,
    });
  }

  /** A yes/no cell; its name also carries the state, "…: Queen seen: Yes". */
  toggle(hiveName: string, column: string): Locator {
    return this.page.getByRole('button', {
      name: new RegExp(`^${hiveName}: ${column}: `),
    });
  }

  async setTemperature(degrees: number) {
    await this.temperatureInput.fill(String(degrees));
  }

  async setCondition(name: 'Sunny' | 'Partly cloudy' | 'Cloudy' | 'Rainy') {
    await this.weatherConditions.getByRole('button', { name }).click();
  }

  async openColumns() {
    await this.columnsButton.click();
    await expect(this.columnsMenu).toBeVisible();
  }

  async toggleColumn(name: string) {
    await this.columnsMenu.getByRole('menuitemcheckbox', { name }).click();
  }

  async closeColumns() {
    await this.page.keyboard.press('Escape');
    await expect(this.columnsMenu).toBeHidden();
  }

  /**
   * Type down one column from the first row, the way a beekeeper would: each
   * value is confirmed with Enter, which moves to the hive below.
   */
  async typeDownColumn(
    firstHive: string,
    column: string,
    values: readonly (string | number)[],
    delay = 0,
  ) {
    await this.cell(firstHive, column).click();
    for (const value of values) {
      await this.page.keyboard.type(String(value), { delay });
      await this.page.keyboard.press('Enter');
      if (delay) await this.page.waitForTimeout(delay * 2);
    }
  }

  /** Mark a yes/no column from the first row down with the y and n keys. */
  async markDownColumn(
    firstHive: string,
    column: string,
    values: readonly boolean[],
    delay = 0,
  ) {
    await this.toggle(firstHive, column).focus();
    for (const value of values) {
      await this.page.keyboard.press(value ? 'y' : 'n');
      await this.page.keyboard.press('ArrowDown');
      if (delay) await this.page.waitForTimeout(delay * 2);
    }
  }

  /** Save the filled rows and wait until each one links to its inspection. */
  async save(count: number) {
    await this.saveButton.click();
    await expect(this.savedLinks).toHaveCount(count);
  }
}
