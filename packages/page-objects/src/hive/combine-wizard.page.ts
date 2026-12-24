import { expect, Locator, Page } from '@playwright/test';
import { HiveActionSidebar } from './hive-action-sidebar.page';

/** The "Combine colonies" wizard on a hive page: hives, queen, details, confirm. */
export class CombineWizard {
  readonly page: Page;
  readonly openButton: Locator;
  readonly dialog: Locator;
  readonly otherHiveSelect: Locator;
  readonly nextButton: Locator;
  readonly dateInput: Locator;
  readonly moveBoxesCheckbox: Locator;
  readonly notesInput: Locator;
  /** The last step's list of what will happen. */
  readonly summary: Locator;
  readonly confirmButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.openButton = new HiveActionSidebar(page).action('Combine colonies');
    this.dialog = page.getByRole('dialog', { name: /^Combine colonies/ });
    this.otherHiveSelect = this.dialog.getByLabel('Combine with');
    this.nextButton = this.dialog.getByRole('button', { name: 'Next' });
    this.dateInput = this.dialog.getByLabel('Date of combine');
    this.moveBoxesCheckbox = this.dialog.getByRole('checkbox', {
      name: 'Move boxes onto the surviving hive',
    });
    this.notesInput = this.dialog.getByLabel('Notes');
    this.summary = this.dialog.locator('dl');
    this.confirmButton = this.dialog.getByRole('button', {
      name: 'Combine colonies',
    });
  }

  /** A choice card: a hive, a queen or what happened to the other queen. */
  option(name: string | RegExp): Locator {
    return this.dialog.getByRole('button', { name });
  }

  async open() {
    await this.openButton.click();
    await expect(this.dialog).toBeVisible();
  }

  async pickOtherHive(name: string) {
    await this.otherHiveSelect.click();
    await this.page.getByRole('option', { name, exact: true }).click();
  }

  async next() {
    await this.nextButton.click();
  }

  async confirm() {
    await this.confirmButton.click();
    await expect(this.dialog).toBeHidden();
  }
}
