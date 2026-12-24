import {
  ApiaryDetailPage,
  ApiaryVarroaTab,
  BulkInspectionSheet,
  CombineWizard,
  HiveDetailPage,
  LotDetailPage,
  PublicLotPage,
  SeasonsEditorPageObject,
} from 'page-objects';
import { expect, GUIDE_MODE, test } from './guide.fixture';
import { daysFromNow, seedVarroaHistory } from './varroa-history';
import { mockWeather } from './weather-mock';

// A release Short: the headline features of v0.21.0, a few seconds each. Each
// one has its own full guide. Portrait only; CI runs it as a plain test on
// desktop.
test.describe('Guides', { tag: ['@guide'] }, () => {
  test('What’s new in Hive Pal 0.21', async ({ page, g, demo }, testInfo) => {
    test.skip(
      GUIDE_MODE && testInfo.project.name !== 'guides-mobile',
      'short: recorded in the mobile pass only',
    );
    const { api, apiaryId } = demo.user;
    await seedVarroaHistory(api, demo.hives);
    // Today's count takes Hive 1 over the threshold.
    await api.createAction({
      hiveId: demo.hives['Hive 1'].id,
      details: {
        type: 'VARROA_COUNT',
        method: 'ALCOHOL_WASH',
        mites: 12,
        sampleSize: 300,
      },
    });
    const { id: lotId } = await api.createLot({
      harvestIds: [demo.pastHarvest.id],
      honeyType: 'Linden',
      bottledAt: isoDate(daysFromNow(-7)),
      bestBefore: isoDate(daysFromNow(2 * 365)),
    });
    await mockWeather(page, apiaryId);

    const apiary = new ApiaryDetailPage(page);
    const varroa = new ApiaryVarroaTab(page);
    const seasons = new SeasonsEditorPageObject(page);
    const sheet = new BulkInspectionSheet(page);
    const hive = new HiveDetailPage(page);
    const combine = new CombineWizard(page);
    const lot = new LotDetailPage(page);
    const publicLot = new PublicLotPage(page);

    await apiary.goto(apiaryId);
    await varroa.open();

    await g.say('What’s new in Hive Pal?', {
      voiceover: 'What’s new in Hive Pal? Here are five big things.',
    });

    // -- 1: varroa -------------------------------------------------------------
    await expect(varroa.tiles.first()).toContainText('Hive 1');
    await expect(varroa.tile('Hive 1')).toContainText('Above threshold');
    await g.point(varroa.tile('Hive 1'), '1. Varroa monitoring', {
      voiceover:
        'One: varroa monitoring. Record your mite counts, and see which hive needs you first.',
    });

    // -- 2: seasons ------------------------------------------------------------
    await g.do(
      '2. Seasons',
      async () => {
        await apiary.tab('Seasons').click();
        await expect(seasons.yearStrip).toBeVisible();
      },
      {
        target: apiary.tab('Seasons'),
        reveal: seasons.yearStrip,
        voiceover:
          'Two: seasons. Plan the year once, with its own inspections and feeding for every season.',
      },
    );

    // -- 3: bulk inspections ---------------------------------------------------
    await g.do(
      '3. Bulk inspections',
      async () => {
        await page.goto('/actions/bulk');
        await sheet.openTab();
      },
      {
        reveal: sheet.entry('Hive 1'),
        voiceover: 'Three: bulk inspections. Write down every hive in one go,',
      },
    );
    await g.do(
      'One card per hive, one save',
      async () => {
        await sheet.cell('Hive 1', 'Strength').fill('8');
        await sheet.toggle('Hive 1', 'Queen seen').click();
      },
      {
        target: sheet.cell('Hive 1', 'Strength'),
        voiceover: 'and save them all together.',
      },
    );
    await expect(sheet.progress).toHaveText('Filled in: 1 of 3 hives');

    // -- 4: combine ------------------------------------------------------------
    await g.do(
      '4. Combine two colonies',
      async () => {
        await hive.goto(demo.hives['Hive 1'].id);
        await combine.open();
        await combine.pickOtherHive('Hive 2');
      },
      {
        voiceover:
          'Four: unite two colonies. Choose which hive continues, and both histories are kept.',
      },
    );
    await expect(combine.option(/^Hive 1/)).toContainText(
      'Hive 2 is merged into it',
    );

    // -- 5: honey lots ---------------------------------------------------------
    await g.do('5. Honey lots', () => lot.goto(lotId), {
      voiceover: 'And five: honey lots. Give your jars a lot number,',
    });
    await g.do('A QR code for your label', () => lot.makePublic(), {
      target: lot.publicSwitch,
      reveal: lot.qrCode,
      voiceover: 'turn on their public page, and print its code on the label.',
    });
    await g.do('This is what people see', () => lot.openPublicPage(), {
      voiceover: 'Whoever scans it can see where their honey is from.',
    });
    await expect(publicLot.lotCard).toContainText('Linden');

    await g.outro({ short: true });
  });
});

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
