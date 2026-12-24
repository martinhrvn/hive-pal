import {
  AddActionDialog,
  ApiaryDetailPage,
  ApiaryVarroaTab,
  AppSidebar,
  HarvestListPage,
  HiveActionSidebar,
  HiveDetailPage,
  VarroaCountForm,
} from 'page-objects';
import type { SmokeApi } from '../tests/smoke/fixtures';
import { expect, test, type Demo } from './guide.fixture';
import { mockWeather } from './weather-mock';

/** A built-in product with a withdrawal period (42 days). */
const PRODUCT = 'CheckMite+';

test.describe('Guides', { tag: ['@guide'] }, () => {
  test('Varroa monitoring: count, treat, compare', async ({
    page,
    g,
    demo,
  }) => {
    await seedVarroaHistory(demo.user.api, demo.hives);
    await mockWeather(page, demo.user.apiaryId);
    const hive = new HiveDetailPage(page);
    const sidebar = new HiveActionSidebar(page);
    const count = new VarroaCountForm(page);
    const actions = new AddActionDialog(page);
    const apiary = new ApiaryDetailPage(page);
    const varroa = new ApiaryVarroaTab(page);
    const harvests = new HarvestListPage(page);

    await hive.goto(demo.hives['Hive 1'].id);
    await expect(hive.heading('Hive 1')).toBeVisible();

    await g.intro('Varroa monitoring', 'Count, treat, and see if it worked', {
      voiceover:
        'Welcome to Hive Pal. In this guide, we’ll keep an eye on varroa: count the mites, see when it’s time to treat, and check every hive in the apiary at a glance.',
    });

    // -- Do: record a count --------------------------------------------------
    await g.chapter('Count the mites', 'From a jar of bees to a percentage', {
      voiceover: 'It all starts with a count.',
    });
    await g.do('Click “Record varroa count”', () => count.open(), {
      target: count.openButton,
      voiceover: 'On the hive’s page, click Record varroa count.',
    });
    await g.point(count.methods, 'Pick how you counted', {
      voiceover:
        'Pick how you counted. A sticky board, a sugar roll, an alcohol wash, or carbon dioxide: use whichever you prefer.',
    });
    await g.do('Alcohol wash', () => count.pickMethod('Alcohol wash'), {
      target: count.method('Alcohol wash'),
      voiceover: 'We did an alcohol wash.',
    });
    await g.do(
      'Not sure how? The steps are right here',
      () => count.toggleMethodGuide(),
      {
        target: count.methodGuideToggle,
        reveal: true,
        voiceover:
          'If you haven’t done one before, open the instructions, and follow them step by step.',
      },
    );
    await g.do('Fold them away again', () => count.toggleMethodGuide(), {
      target: count.methodGuideToggle,
      voiceover: 'Once you know them, just leave them folded.',
    });
    await expect(count.sampleSizeInput).toHaveValue('300');
    await g.point(count.sampleSizeInput, 'Half a cup is about 300 bees', {
      voiceover:
        'The sample is already set to three hundred bees, which is about half a cup.',
    });
    await g.do('Enter the mites you counted', () => count.fillMites(12), {
      target: count.mitesInput,
      voiceover: 'So all that’s left is the mites. We found twelve.',
    });
    await expect(count.load).toContainText('4% infestation');
    await expect(count.load).toContainText(
      'At or above the 3% treatment threshold',
    );
    await g.point(count.load, '4% is above the 3% threshold', {
      voiceover:
        'Hive Pal does the maths. That’s four percent, and it warns you, because the treatment threshold is three.',
    });
    await g.do('Save the count', () => count.save(), {
      target: count.saveCountButton,
      voiceover: 'Save the count, and it’s on record.',
    });

    const alert = sidebar.alert(/High varroa count in hive "Hive 1"/);
    await expect(alert).toBeVisible();
    await g.point(sidebar.alerts, 'A high count also raises an alert', {
      voiceover:
        'Because the count is high, there’s also an alert now, so you won’t forget about it.',
    });

    // -- Show: the chart -----------------------------------------------------
    await g.do('Open Analytics', () => hive.tab('Analytics').click(), {
      target: hive.tab('Analytics'),
      voiceover:
        'One number doesn’t say much on its own, so let’s look at the trend, under Analytics.',
    });
    const chart = hive.chart('Varroa load');
    await expect(chart.locator('[data-test="varroa-chart"]')).toBeVisible();
    await g.point(chart, 'Every count on one line, and it’s climbing', {
      voiceover:
        'Every count of this hive is on the varroa chart. It has been climbing for weeks, and now it has crossed the dashed line, your threshold.',
    });

    // -- Do: treat -----------------------------------------------------------
    await g.chapter('Treat the hive', 'With an end date that counts', {
      voiceover: 'So, it’s time to treat.',
    });
    await g.do('Back to Overview', () => hive.tab('Overview').click(), {
      target: hive.tab('Overview'),
      voiceover: 'Go back to the overview,',
    });
    await g.do('Add Entry → Action', () => actions.open(), {
      target: actions.addEntryButton,
      voiceover: 'click Add Entry, then Action,',
    });
    await g.do('Treatment', () => actions.actionType('Treatment').click(), {
      target: actions.actionType('Treatment'),
      voiceover: 'and choose Treatment.',
    });
    await g.do('Pick the product', () => actions.pickProduct(PRODUCT), {
      target: actions.productSelect,
      voiceover:
        'Pick the product you’re using. Ours are strips that stay in the hive for a few weeks.',
    });
    await g.do('How much you used', () => actions.fillAmount(2), {
      target: actions.amountInput,
      voiceover: 'Enter how much you used,',
    });
    const end = daysFromNow(42);
    await g.do('When does it end?', () => actions.pickEndDate(end), {
      target: actions.endDateButton,
      voiceover:
        'and the day the treatment ends. This one matters: the withdrawal period, when you shouldn’t harvest, is counted from the last day, not the first.',
    });
    await g.do(
      'Save',
      async () => {
        await actions.treatmentSaveButton.click();
        await actions.save();
      },
      { target: actions.treatmentSaveButton, voiceover: 'Then save.' },
    );
    await expect(actions.withdrawalActive).toBeVisible();
    await expect(alert).toBeHidden();
    await g.point(actions.withdrawalActive, 'Don’t harvest until this day', {
      voiceover:
        'The hive now shows that it’s in withdrawal, and until which day.',
    });

    // -- Show: the whole apiary ----------------------------------------------
    await g.chapter('The whole apiary', 'Every hive side by side', {
      voiceover: 'That’s one hive. But how are the others doing?',
    });
    await g.do(
      'Open the apiary’s Varroa tab',
      async () => {
        await apiary.goto(demo.user.apiaryId);
        await varroa.open();
      },
      { voiceover: 'Open your apiary, and go to the Varroa tab.' },
    );
    await expect(varroa.tiles).toHaveCount(3);
    await expect(varroa.tiles.first()).toContainText('Hive 1');
    await g.point(varroa.overview, 'One tile per hive, most urgent first', {
      voiceover:
        'There’s a tile for every hive, with its latest count, its trend, and the past year as a small chart. The hives that need you most come first.',
    });
    await expect(varroa.tile('Hive 1')).toContainText('Treated since');
    await expect(varroa.tile('Hive 1')).toContainText('Rising');
    await expect(varroa.tile('Hive 2')).toContainText('mites/day');
    await expect(varroa.tile('Hive 3')).toContainText('Falling');
    await g.tour([
      [
        varroa.tile('Hive 1'),
        'Hive 1: high, but treated since',
        {
          voiceover:
            'Hive 1 was above the threshold, but it has been treated since, so there’s nothing more to do for now.',
        },
      ],
      [
        varroa.tile('Hive 2'),
        'Hive 2: counted on a sticky board, in mites a day',
        {
          voiceover:
            'Hive 2 was counted with a sticky board, so it’s shown in mites a day.',
        },
      ],
      [
        varroa.tile('Hive 3'),
        'Hive 3: falling after its treatment',
        {
          voiceover:
            'And Hive 3 was treated weeks ago. Its count has dropped right down, so the treatment did its job.',
        },
      ],
    ]);

    // -- Configure: thresholds and reminder ------------------------------------
    await g.point(varroa.thresholdPercentInput, 'Set your own thresholds', {
      voiceover:
        'Below the tiles, you can set your own thresholds, because what counts as too many mites depends on the season, and on where you keep bees.',
    });
    await g.do(
      'Get a reminder when a count is due',
      () => varroa.setReminder(30),
      {
        target: varroa.reminderInput,
        voiceover:
          'You can also ask for a reminder. If a hive hasn’t been counted for thirty days, Hive Pal will let you know.',
      },
    );

    // -- Show: the harvest warning -------------------------------------------
    await g.chapter('Before you harvest', 'A warning when it’s too early', {
      voiceover: 'One last thing, for when the honey is ready.',
    });
    await g.do(
      'Start a harvest',
      async () => {
        await new AppSidebar(page).nav('All Harvests').click();
        await expect(harvests.heading).toBeVisible();
        await harvests.wizard.open();
      },
      { voiceover: 'Start a harvest, and pick the hive we just treated.' },
    );
    await g.do(
      'Pick the treated hive',
      () => harvests.wizard.selectHive({ name: 'Hive 1' }),
      {
        target: harvests.wizard.hiveCheckbox('Hive 1'),
        voiceover: 'Hive 1 is already marked in red, and when you tick it,',
      },
    );
    await expect(harvests.wizard.withdrawalWarning).toContainText('Hive 1');
    await g.point(
      harvests.wizard.withdrawalWarning,
      'Still in withdrawal: better leave this one',
      {
        voiceover:
          'you get a clear warning that its withdrawal isn’t over. So you’ll know to leave this honey for later.',
      },
    );
    await g.say('Count, treat, and count again', {
      voiceover:
        'So count, treat when you need to, and count again. Your bees will thank you.',
    });
    await g.outro();
  });
});

/**
 * Three hives with a different varroa story: Hive 1 climbs towards the
 * threshold (alcohol wash), Hive 2 stays low on the sticky board, and Hive 3
 * was high, got treated, and dropped.
 */
async function seedVarroaHistory(api: SmokeApi, hives: Demo['hives']) {
  const wash = (hive: keyof Demo['hives'], days: number, mites: number) =>
    api.createAction({
      hiveId: hives[hive].id,
      date: daysFromNow(-days).toISOString(),
      details: {
        type: 'VARROA_COUNT',
        method: 'ALCOHOL_WASH',
        mites,
        sampleSize: 300,
      },
    });
  const board = (days: number, mites: number) =>
    api.createAction({
      hiveId: hives['Hive 2'].id,
      date: daysFromNow(-days).toISOString(),
      details: { type: 'VARROA_COUNT', method: 'NATURAL_DROP', mites, days: 3 },
    });

  for (const { id } of Object.values(hives))
    await api.createInspection({
      hiveId: id,
      date: daysFromNow(-6).toISOString(),
      observations: { strength: 7, queenSeen: true },
    });
  await wash('Hive 1', 76, 2);
  await wash('Hive 1', 48, 4);
  await wash('Hive 1', 21, 7);
  await board(70, 6);
  await board(42, 9);
  await board(14, 9);
  await wash('Hive 3', 63, 6);
  await wash('Hive 3', 49, 11);
  await api.createAction({
    hiveId: hives['Hive 3'].id,
    date: daysFromNow(-47).toISOString(),
    details: {
      type: 'TREATMENT',
      product: 'Formic Acid',
      quantity: 60,
      unit: 'ml',
      endDate: daysFromNow(-37).toISOString(),
      miteCountMethod: 'ALCOHOL_WASH',
      miteCountBefore: 11,
      miteCountAfter: 1,
      miteSampleSize: 300,
    },
  });
  await wash('Hive 3', 20, 1);
}

/** Noon, `days` days from today (negative: ago). */
function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(12, 0, 0, 0);
  return d;
}
