import {
  HarvestDetailPage,
  HarvestListPage,
  LotDetailPage,
  LotListPage,
  PublicLotPage,
} from 'page-objects';
import { expect, test } from './guide.fixture';

test.describe('Guides', { tag: ['@guide'] }, () => {
  test('Honey lots: from harvest to jar', async ({ page, g, demo }) => {
    const { api } = demo.user;
    // A second harvest, so the lot has more than one to bring together.
    const second = await api.createHarvest({
      date: daysAgo(30),
      harvestHives: [{ hiveId: demo.hives['Hive 3'].id, framesTaken: 5 }],
    });
    await api.setHarvestWeight(second.id, 9);
    await api.finalizeHarvest(second.id);

    const harvests = new HarvestListPage(page);
    const harvest = new HarvestDetailPage(page);
    const lots = new LotListPage(page);
    const lot = new LotDetailPage(page);
    const publicLot = new PublicLotPage(page);

    await harvests.goto();
    await expect(harvests.historyRows).toHaveCount(2);

    await g.intro('Honey lots', 'From the harvest to the label on the jar', {
      voiceover:
        'Welcome to Hive Pal. In this guide, we’ll follow honey from the harvest into the jar: give it a lot number, and a code for the label that anyone can scan.',
    });

    // -- Do: describe the honey ----------------------------------------------
    await g.chapter('Describe the honey', 'Moisture, type and best before', {
      voiceover: 'First, let’s write down what kind of honey this is.',
    });
    await g.do(
      'Open a finished harvest',
      () => harvests.openHarvest(harvests.historyRows.last()),
      {
        target: harvests.historyRows.last(),
        voiceover: 'Open a harvest you’ve already finished.',
      },
    );
    await expect(harvest.heading).toBeVisible();
    await g.point(harvest.traceabilityCard, 'Everything a label needs', {
      voiceover:
        'The Traceability card holds what you need for a label, and you can fill it in even after the harvest is completed.',
    });
    await g.do('Click Edit', () => harvest.editTraceabilityButton.click(), {
      target: harvest.editTraceabilityButton,
      voiceover: 'Click Edit.',
    });
    await g.do('Moisture', () => harvest.moistureInput.fill('17.8'), {
      target: harvest.moistureInput,
      voiceover: 'Enter the moisture from your refractometer,',
    });
    await g.do('Honey type', () => harvest.honeyTypeInput.fill('Linden'), {
      target: harvest.honeyTypeInput,
      voiceover: 'what the bees were foraging on,',
    });
    await g.do(
      'Best before',
      () => harvest.bestBeforeInput.fill(yearsFromNow(2)),
      {
        target: harvest.bestBeforeInput,
        voiceover: 'and a best before date.',
      },
    );
    await g.do('Save', () => harvest.saveTraceability(), {
      target: harvest.saveTraceabilityButton,
      voiceover: 'Then save.',
    });
    await expect(harvest.traceabilityCard).toContainText('17.8');
    await expect(harvest.traceabilityCard).toContainText('Linden');

    // -- Do: generate the lot ------------------------------------------------
    await g.chapter('Create a lot', 'One number for what goes into the jars', {
      voiceover:
        'Now for the lot. A lot is the honey you put into jars together, and it has one number.',
    });
    const number = await g.do(
      'Generate the next lot number',
      () => harvest.generateLot(),
      {
        target: harvest.generateLotButton,
        voiceover:
          'Click Generate, and this harvest gets the next free number.',
      },
    );
    expect(number).toMatch(/^L\d{4}-001$/);
    await g.do('Open the lot', () => harvest.openLot(), {
      target: harvest.lotLink,
      voiceover: 'Click the number to open the lot.',
    });
    await expect(lot.heading).toContainText(number);
    await expect(lot.detailsCard).toContainText('18 kg');
    await g.point(lot.harvestsCard, 'The harvests in this lot', {
      voiceover:
        'Here’s the harvest it came from. If you blend honey from several harvests, they can all go into the same lot.',
    });
    await g.do('Add another harvest', () => lot.addFirstAvailableHarvest(), {
      target: lot.harvestSelect,
      voiceover: 'Just pick another one, and add it.',
    });
    await expect(lot.detailsCard).toContainText('27 kg');
    await g.point(lot.detailsCard, 'The weights are added up for you', {
      voiceover:
        'Hive Pal adds up the weight, so you can see how much honey you have to bottle: twenty-seven kilos.',
    });
    await g.do(
      'Bottled on',
      async () => {
        await lot.openEdit();
        await lot.setBottledOn(isoDate(new Date()));
        await lot.saveEdit();
      },
      {
        target: lot.editButton,
        voiceover:
          'When the honey is in the jars, click Edit, and add the day you bottled it.',
      },
    );

    // -- Do: the public page -------------------------------------------------
    await g.chapter('A code for your label', 'Let people see their honey', {
      voiceover:
        'Next comes the fun part. You can let people who buy your honey see where it’s from.',
    });
    await g.point(lot.publicCard, 'The public page is off until you say so', {
      voiceover:
        'Each lot can have a public page. It’s off by default, and this text tells you exactly what it will show.',
    });
    await g.do('Turn it on', () => lot.makePublic(), {
      target: lot.publicSwitch,
      voiceover: 'Turn it on,',
    });
    await g.point(lot.qrCode, 'A QR code for this lot', {
      voiceover: 'and you get a code for this lot.',
    });
    await g.point(lot.downloadSvgButton, 'Download it for your labels', {
      voiceover:
        'Download it, and put it on your labels. S V G is the best choice for printing, because it stays sharp at any size.',
    });
    await g.do('What people see', () => lot.openPublicPage(), {
      target: lot.publicLink,
      voiceover: 'And this is what people see when they scan the jar.',
    });
    await expect(publicLot.heading).toContainText(number);
    await expect(publicLot.harvestCards).toHaveCount(2);
    await g.tour([
      [
        publicLot.lotCard,
        'The lot number and the day it was bottled',
        {
          voiceover: 'At the top is the lot number, and when it was bottled,',
        },
      ],
      [
        publicLot.harvestCards.filter({ hasText: 'Linden' }),
        'Each harvest: when, where, and what kind of honey',
        {
          voiceover:
            'and below, each harvest, with its date, your apiary’s name, and the kind of honey.',
        },
      ],
    ]);
    await expect(page.getByText('Spring honey')).toHaveCount(0);
    await g.say('Your notes and your apiary’s location stay private', {
      voiceover:
        'Your notes, and the place where you keep your bees, are never shown.',
    });

    // -- Configure: numbering --------------------------------------------------
    await g.chapter('Make the numbers yours', 'All lots and their pattern', {
      voiceover: 'To finish, let’s look at all your lots together.',
    });
    await g.do(
      'Open Lots',
      async () => {
        await harvests.goto();
        await lots.openFromSidebar();
      },
      {
        voiceover: 'You’ll find them under Harvests, in the sidebar.',
      },
    );
    await expect(lots.rows).toHaveCount(1);
    await expect(lots.rows.first()).toContainText('Public');
    await g.point(lots.rows.first(), 'Every lot, with its weight and dates', {
      voiceover:
        'Every lot is on this list, with its dates, its weight, and whether its page is public.',
    });
    await g.do('Open Lot settings', () => lots.openSettings(), {
      target: lots.settingsButton,
      voiceover: 'In the lot settings,',
    });
    await g.point(lots.patternInput, 'Choose how the numbers look', {
      voiceover:
        'you can choose how your numbers look. They count up across all your apiaries, and start again each year.',
    });
    await g.do(
      'Add your name for the public page',
      () => lots.producerNameInput.fill('Meadow Honey'),
      {
        target: lots.producerNameInput,
        voiceover:
          'And you can add your name, or your brand, to show on the public pages.',
      },
    );
    await g.do('Save', () => lots.saveSettings(), {
      target: lots.settingsDialog.getByRole('button', { name: 'Save' }),
      voiceover: 'Save, and you’re set.',
    });
    await g.say('That’s your honey, from hive to jar', {
      voiceover: 'And that’s your honey, all the way from the hive to the jar.',
    });
    await g.outro();
  });
});

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function yearsFromNow(years: number): string {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return isoDate(d);
}

function daysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(10, 0, 0, 0);
  return d.toISOString();
}
