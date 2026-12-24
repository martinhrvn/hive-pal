import { AppSidebar, BulkInspectionSheet, HiveDetailPage } from 'page-objects';
import {
  DEMO_HIVES,
  expect,
  GUIDE_MODE,
  test,
  TYPING_DELAY_MS,
} from './guide.fixture';
import { mockWeather } from './weather-mock';

const HIVES = [...DEMO_HIVES, 'Hive 4', 'Hive 5', 'Hive 6'] as const;
/** Strength at the last visit, shown in grey in the sheet. */
const LAST_STRENGTH = [7, 6, 8, 5, 7, 6];

test.describe('Guides', { tag: ['@guide'] }, () => {
  test('Bulk inspections: every hive on one sheet', async ({
    page,
    g,
    demo,
  }) => {
    const { api } = demo.user;
    await mockWeather(page, demo.user.apiaryId);
    const ids: Record<string, string> = {};
    for (const [i, name] of HIVES.entries()) {
      const id =
        name in demo.hives
          ? demo.hives[name as keyof typeof demo.hives].id
          : (await api.createHive({ name })).id;
      ids[name] = id;
      await api.createInspection({
        hiveId: id,
        date: daysAgo(12),
        observations: { strength: LAST_STRENGTH[i], queenSeen: true },
      });
    }

    const sheet = new BulkInspectionSheet(page);
    const hive = new HiveDetailPage(page);
    // Keys pressed one by one, so the typing can be followed in the video.
    const keyDelay = GUIDE_MODE ? TYPING_DELAY_MS * 2 : 0;

    await page.goto('/');
    await expect(new AppSidebar(page).nav('Bulk Add')).toBeVisible();

    await g.intro('Bulk inspections', 'Every hive on one sheet', {
      voiceover:
        'Welcome to Hive Pal. Back from the apiary with a page full of notes? In this guide, we’ll enter all your inspections at once, on a single sheet.',
    });

    // -- Show: the sheet -------------------------------------------------------
    await g.do('Open Bulk Add', () => sheet.openFromSidebar(), {
      target: new AppSidebar(page).nav('Bulk Add'),
      voiceover: 'In the sidebar, open Bulk Add,',
    });
    await g.do('Inspections', () => sheet.openTab(), {
      target: sheet.inspectionsTab,
      voiceover: 'and switch to Inspections.',
    });
    await expect(sheet.rows).toHaveCount(HIVES.length);
    await g.point(sheet.table, 'One row per hive, one column per observation', {
      voiceover:
        'It works like a spreadsheet. Each hive has a row, and each thing you check has a column.',
    });
    await g.point(sheet.hivePicker, 'Skipped a hive? Untick it', {
      voiceover:
        'All your hives are here to begin with. If you skipped one, just untick it.',
    });

    // -- Do: the shared header -------------------------------------------------
    await g.chapter('Set it once', 'Date and weather for the whole visit', {
      voiceover:
        'The date and the weather are the same for every hive, so you only set them once.',
    });
    await g.do('Temperature', () => sheet.setTemperature(18), {
      target: sheet.temperatureInput,
      voiceover: 'It was eighteen degrees,',
    });
    await g.do('Sunny', () => sheet.setCondition('Sunny'), {
      target: sheet.weatherConditions,
      voiceover: 'and sunny.',
    });

    // -- Do: fill it in --------------------------------------------------------
    await g.chapter('Fill it in', 'Straight from the keyboard', {
      voiceover: 'Now for the notes. You can keep your hands on the keyboard.',
    });
    await expect(sheet.cell('Hive 1', 'Strength')).toHaveAttribute(
      'placeholder',
      '7',
    );
    await g.point(
      sheet.cell('Hive 1', 'Strength'),
      'In grey: the strength at your last visit',
      {
        voiceover:
          'The grey number is the strength from your last visit, so you can see right away if a colony is growing.',
      },
    );
    await g.do(
      'Type a number, press Enter, next hive',
      () =>
        sheet.typeDownColumn(
          'Hive 1',
          'Strength',
          [8, 7, 8, 4, 8, 7],
          keyDelay,
        ),
      {
        target: sheet.cell('Hive 1', 'Strength'),
        voiceover:
          'Type a number, press Enter, and you’re on the next hive. All the way down the column.',
      },
    );
    await expect(sheet.cell('Hive 6', 'Strength')).toHaveValue('7');
    await g.do(
      'Queen seen? Y for yes, N for no',
      () =>
        sheet.markDownColumn(
          'Hive 1',
          'Queen seen',
          [true, true, true, false, true, true],
          keyDelay,
        ),
      {
        target: sheet.toggle('Hive 1', 'Queen seen'),
        voiceover:
          'For the queen, press Y if you saw her, and N if you didn’t. The arrow keys take you down.',
      },
    );
    await expect(sheet.toggle('Hive 4', 'Queen seen')).toHaveAccessibleName(
      'Hive 4: Queen seen: No',
    );
    await g.do(
      'Add a note where something is off',
      () =>
        sheet
          .cell('Hive 4', 'Notes')
          .fill('No eggs, check for a queen next week'),
      {
        target: sheet.cell('Hive 4', 'Notes'),
        voiceover:
          'Hive 4 has dropped, and we didn’t find a queen. That’s worth a note.',
      },
    );
    await g.do(
      'Choose your own columns',
      async () => {
        await sheet.openColumns();
        await sheet.toggleColumn('Brood Pattern');
        await sheet.closeColumns();
      },
      {
        target: sheet.columnsButton,
        voiceover:
          'And if you look at other things, choose your own columns. Leave out what you don’t need, or add more, like the brood pattern.',
      },
    );
    await expect(sheet.columnHeader('Brood Pattern')).toBeVisible();

    // -- Do: save --------------------------------------------------------------
    await g.chapter('Save them all', 'Six inspections, one click', {
      voiceover: 'When you’re done, there’s just one button left.',
    });
    await expect(sheet.progress).toHaveText('Filled in: 6 of 6 hives');
    await g.point(sheet.progress, 'Only the rows you filled in are saved', {
      voiceover:
        'Hive Pal only saves the rows you’ve filled in. If you get interrupted, don’t worry, the sheet will wait for you.',
    });
    await g.do('Save', () => sheet.save(HIVES.length), {
      target: sheet.saveButton,
      voiceover: 'Save, and that’s six inspections in one go.',
    });
    const note = hive.timelineEntry('No eggs, check for a queen');
    await g.do(
      'Each one is on its hive’s timeline',
      async () => {
        await hive.goto(ids['Hive 4']);
        await expect(note).toBeVisible();
      },
      {
        voiceover:
          'Each one is a full inspection, so let’s have a look at Hive 4.',
      },
    );
    await g.point(note, 'And there’s our note', {
      voiceover: 'There’s our note, right on its timeline.',
    });
    await g.say('Less typing, more time with your bees', {
      voiceover: 'Less typing, and more time with your bees.',
    });
    await g.outro();
  });
});

function daysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}
