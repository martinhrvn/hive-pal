import { expect, Locator, Page } from '@playwright/test';

/** `/harvests/lots/:id`: the lot's details, its harvests and the public page. */
export class LotDetailPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly detailsCard: Locator;
  readonly editButton: Locator;
  readonly editDialog: Locator;
  readonly bottledOnInput: Locator;
  readonly saveButton: Locator;
  readonly harvestsCard: Locator;
  /** One link per harvest in the lot, named after its date. */
  readonly harvestLinks: Locator;
  readonly harvestSelect: Locator;
  readonly addHarvestButton: Locator;
  readonly publicCard: Locator;
  readonly publicSwitch: Locator;
  readonly qrCode: Locator;
  /** The public page's address, next to the QR code. */
  readonly publicLink: Locator;
  readonly downloadSvgButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: /^Lot /, level: 1 });
    this.detailsCard = card(page, 'Lot details');
    this.editButton = this.detailsCard.getByRole('button', { name: 'Edit' });
    this.editDialog = page.getByRole('dialog', { name: 'Edit lot' });
    this.bottledOnInput = this.editDialog.getByLabel('Bottled on');
    this.saveButton = this.editDialog.getByRole('button', { name: 'Save' });
    this.harvestsCard = card(page, 'Harvests');
    this.harvestLinks = this.harvestsCard.getByRole('link');
    this.harvestSelect = this.harvestsCard.getByRole('combobox', {
      name: 'Pick a harvest',
    });
    this.addHarvestButton = this.harvestsCard.getByRole('button', {
      name: 'Add',
      exact: true,
    });
    this.publicCard = card(page, 'Public page');
    this.publicSwitch = this.publicCard.getByRole('switch');
    this.qrCode = this.publicCard.getByRole('img', { name: /^QR code for/ });
    this.publicLink = this.publicCard.getByRole('link');
    this.downloadSvgButton = this.publicCard.getByRole('button', {
      name: 'Download SVG',
    });
  }

  async goto(lotId: string) {
    await this.page.goto(`/harvests/lots/${lotId}`);
    await expect(this.heading).toBeVisible();
  }

  async openEdit() {
    await this.editButton.click();
    await expect(this.editDialog).toBeVisible();
  }

  /** `date` as YYYY-MM-DD. */
  async setBottledOn(date: string) {
    await this.bottledOnInput.fill(date);
  }

  async saveEdit() {
    await this.saveButton.click();
    await expect(this.editDialog).toBeHidden();
  }

  /** Add the first harvest offered that is not in a lot yet. */
  async addFirstAvailableHarvest() {
    const before = await this.harvestLinks.count();
    await this.harvestSelect.click();
    await this.page.getByRole('option').first().click();
    await this.addHarvestButton.click();
    await expect(this.harvestLinks).toHaveCount(before + 1);
  }

  async makePublic() {
    await this.publicSwitch.click();
    await expect(this.qrCode).toBeVisible();
  }

  /**
   * Open the public page in this tab. Its link opens a new one, which a
   * recording of this page would miss.
   */
  async openPublicPage() {
    const url = await this.publicLink.getAttribute('href');
    await this.page.goto(url!);
  }
}

function card(page: Page, title: string): Locator {
  return page.locator('[data-slot="card"]').filter({
    has: page
      .locator('[data-slot="card-title"]')
      .getByText(title, { exact: true }),
  });
}
