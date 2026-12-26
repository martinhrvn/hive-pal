import { expect, Locator, Page } from '@playwright/test';
import { HiveActionSidebar } from './hive-action-sidebar.page';

export type VarroaCountMethod =
  'Natural drop' | 'Sugar roll' | 'Alcohol wash' | 'CO₂' | 'Other';

/** The varroa count form, opened with "Record varroa count" on a hive page. */
export class VarroaCountForm {
  readonly page: Page;
  readonly openButton: Locator;
  readonly dialog: Locator;
  readonly methods: Locator;
  /** Folded "How it's done" steps for the chosen method. */
  readonly methodGuide: Locator;
  readonly methodGuideToggle: Locator;
  readonly mitesInput: Locator;
  readonly sampleSizeInput: Locator;
  /** The count as % infestation or mites a day, red above the threshold. */
  readonly load: Locator;
  /** Confirms the count, before the dialog's own save. */
  readonly saveCountButton: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.openButton = new HiveActionSidebar(page).action('Record varroa count');
    this.dialog = page.getByRole('dialog', { name: 'Add Actions' });
    this.methods = this.dialog.locator('[data-test="varroa-method"]');
    this.methodGuide = this.dialog.locator('[data-test="varroa-method-guide"]');
    this.methodGuideToggle = this.methodGuide.getByRole('button');
    this.mitesInput = this.dialog.getByLabel('Mites counted');
    this.sampleSizeInput = this.dialog.getByLabel('Bees in the sample');
    this.load = this.dialog.locator('[data-test="varroa-load"]');
    this.saveCountButton = this.dialog.getByRole('button', {
      name: 'Save',
      exact: true,
    });
    this.saveButton = this.dialog.getByRole('button', { name: 'Save Actions' });
  }

  async open() {
    await this.openButton.click();
    await expect(this.methods).toBeVisible();
  }

  method(name: VarroaCountMethod): Locator {
    return this.methods.getByRole('checkbox', { name });
  }

  async pickMethod(name: VarroaCountMethod) {
    await this.method(name).click();
    await expect(this.mitesInput).toBeVisible();
  }

  async toggleMethodGuide() {
    await this.methodGuideToggle.click();
  }

  async fillMites(mites: number) {
    await this.mitesInput.fill(String(mites));
    await expect(this.load).toBeVisible();
  }

  async save() {
    await this.saveCountButton.click();
    await this.saveButton.click();
    await expect(this.dialog).toBeHidden();
  }
}
