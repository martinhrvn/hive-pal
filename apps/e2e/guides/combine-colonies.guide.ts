import { CombineWizard, HiveDetailPage } from 'page-objects';
import type { SmokeApi } from '../tests/smoke/fixtures';
import { expect, test } from './guide.fixture';
import { mockWeather } from './weather-mock';

test.describe('Guides', { tag: ['@guide'] }, () => {
  test('Combining two colonies', async ({ page, g, demo }) => {
    const { api } = demo.user;
    await mockWeather(page, demo.user.apiaryId);
    const strong = demo.hives['Hive 1'].id;
    const weak = demo.hives['Hive 2'].id;
    const year = new Date().getFullYear();
    await seedBoxes(api, strong, 2);
    await seedBoxes(api, weak, 1);
    await api.createQueen({ hiveId: strong, year, marking: '12' });
    await api.createQueen({ hiveId: weak, year: year - 2, marking: '7' });

    const lastWeek = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    for (const [hiveId, strength] of [
      [strong, 8],
      [weak, 3],
    ] as const)
      await api.createInspection({
        hiveId,
        date: lastWeek.toISOString(),
        observations: { strength, queenSeen: true },
      });

    const hive = new HiveDetailPage(page);
    const wizard = new CombineWizard(page);

    await hive.goto(strong);
    await expect(hive.heading('Hive 1')).toBeVisible();

    await g.intro('Combining two colonies', 'One strong hive instead of two', {
      voiceover:
        'Welcome to Hive Pal. Sometimes a weak colony won’t make it on its own, and the best thing to do is unite it with a stronger one. In this guide, we’ll record that in Hive Pal.',
    });
    await g.say('Hive 1 is strong. Hive 2 needs help', {
      voiceover:
        'We’re on the page of Hive 1, our strong colony. We’ve just united it with Hive 2.',
    });

    // -- Do: the wizard ------------------------------------------------------
    await g.do('Click “Combine colonies”', () => wizard.open(), {
      target: wizard.openButton,
      voiceover: 'Under Hive Actions, click Combine colonies.',
    });
    await g.do('Pick the other hive', () => wizard.pickOtherHive('Hive 2'), {
      target: wizard.otherHiveSelect,
      voiceover: 'First, pick the other hive. For us, that’s Hive 2.',
    });
    await g.point(wizard.option(/^Hive 1/), 'Which hive continues?', {
      voiceover:
        'Then choose which hive continues. We’re keeping Hive 1, so Hive 2 will be merged into it.',
    });
    await g.do('Next', () => wizard.next(), {
      target: wizard.nextButton,
      voiceover: 'Click Next.',
    });
    await expect(wizard.option(/Currently in Hive 1/)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await g.point(wizard.option(/Currently in Hive 1/), 'Which queen stays?', {
      voiceover:
        'A colony has room for one queen. Hive Pal suggests the one from the hive that continues, but you can keep the other one instead.',
    });
    await g.do(
      'And what happened to the other?',
      () => wizard.option(/^Replaced/).click(),
      {
        target: wizard.option(/^Replaced/),
        voiceover:
          'Then say what happened to the other queen. We took ours out, for another colony, so we choose Replaced.',
      },
    );
    await g.do('Next', () => wizard.next(), {
      target: wizard.nextButton,
      voiceover: 'Next, the details.',
    });
    await g.point(wizard.dateInput, 'United them last week? Change the date', {
      voiceover:
        'It’s dated today. If you did it earlier, pick the right day here.',
    });
    await expect(wizard.moveBoxesCheckbox).toBeChecked();
    await g.point(wizard.moveBoxesCheckbox, 'The boxes can move as well', {
      voiceover:
        'With this ticked, the boxes of Hive 2 are stacked on top of Hive 1, just like at the apiary.',
    });
    await g.do(
      'Note how you did it',
      () => wizard.notesInput.fill('Newspaper method'),
      {
        target: wizard.notesInput,
        voiceover: 'And add a note on how you did it.',
      },
    );
    await g.do('Next', () => wizard.next(), {
      target: wizard.nextButton,
      voiceover: 'Click Next one more time,',
    });
    await expect(wizard.summary).toContainText('Hive 2 (archived)');
    await g.point(wizard.summary, 'Check it before you confirm', {
      voiceover:
        'and check the summary. Everything that’s about to change is listed here.',
    });
    await g.do('Combine colonies', () => wizard.confirm(), {
      target: wizard.confirmButton,
      voiceover: 'It looks right, so let’s combine them.',
    });

    // -- Show: the result ----------------------------------------------------
    await g.chapter('One colony', 'And both histories are kept', {
      voiceover: 'And now there’s one colony.',
    });
    const survived = hive.timelineEntry(/Colony combine: absorbed/);
    await expect(survived).toBeVisible();
    await g.point(survived, 'It’s on the timeline', {
      voiceover: 'The combine is on the timeline of Hive 1,',
    });
    await g.do('The boxes have moved', () => hive.tab('Boxes').click(), {
      target: hive.tab('Boxes'),
      reveal: true,
      voiceover:
        'and under Boxes, the hive is now three boxes high, with the one from Hive 2 on top.',
    });
    await g.do(
      'Hive 2 is archived, not deleted',
      async () => {
        await hive.goto(weak);
        await expect(hive.heading('Hive 2')).toBeVisible();
      },
      {
        voiceover:
          'What about Hive 2? It’s archived, not deleted, so you can always come back to its records.',
      },
    );
    await expect(hive.statusButton).toContainText(/archived/i);
    const merged = hive.timelineEntry(/Colony combine: merged into/);
    await expect(merged).toBeVisible();
    await g.point(merged, 'Its timeline says where the bees went', {
      voiceover: 'And its own timeline says where the bees went.',
    });
    await g.say('One strong colony, ready for the season', {
      voiceover:
        'So your records match your apiary: one strong colony, with both histories kept.',
    });
    await g.outro();
  });
});

/** A stack of brood boxes, `count` high. */
async function seedBoxes(api: SmokeApi, hiveId: string, count: number) {
  const sizes = await api.listFrameSizes();
  const deep = sizes.find(s => s.isBuiltIn && s.name === 'Langstroth Deep');
  await api.setBoxes(
    hiveId,
    Array.from({ length: count }, (_, position) => ({
      position,
      type: 'BROOD',
      variant: 'LANGSTROTH_DEEP',
      frameSizeId: deep?.id ?? null,
      frameCount: 10,
      maxFrameCount: 10,
      hasExcluder: false,
      winterized: false,
      color: count === 1 ? '#f59e0b' : '#3b82f6',
    })),
  );
}
