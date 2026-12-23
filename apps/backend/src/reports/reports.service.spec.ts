import { describe, expect, it, vi } from 'vitest';
import { createServiceTestModule } from '../test/service-test.helper';
import { ApiaryStatisticsDto, ReportPeriod } from './dto/apiary-statistics.dto';
import { ReportsService } from './reports.service';

const statistics = (
  names: { apiary?: string; hive?: string },
  honeyKg = 0,
): ApiaryStatisticsDto =>
  ({
    apiaryName: names.apiary ?? 'Backyard',
    period: { endDate: '2026-12-31' },
    summary: {
      totalHives: 1,
      activeHives: 1,
      totalInspections: 0,
      totalHarvests: 0,
    },
    honeyProduction: {
      totalAmount: 0,
      byHive: [{ hiveId: 'hive-1', amount: honeyKg }],
    },
    feedingTotals: { totalSugarKg: 0, byHive: [] },
    healthScores: {
      averageOverall: null,
      byHive: [
        {
          hiveId: 'hive-1',
          hiveName: names.hive ?? 'Hive A',
          overallScore: null,
          lastInspectionDate: null,
        },
      ],
    },
  }) as unknown as ApiaryStatisticsDto;

async function exportCsv(stats: ApiaryStatisticsDto): Promise<string> {
  const { service } = await createServiceTestModule(ReportsService);
  vi.spyOn(service, 'getApiaryStatistics').mockResolvedValue(stats);
  return service.exportCsv('apiary-1', ReportPeriod.ALL);
}

const ROW_REST = ',0,0,N/A,N/A';

describe('ReportsService.exportCsv', () => {
  it.each([
    ['=1+1', "'=1+1"],
    ['+1', "'+1"],
    ['-2 days', "'-2 days"],
    ['@SUM(A1)', "'@SUM(A1)"],
    ['\t=1+1', '"\'\t=1+1"'],
    ['\r=1+1', '"\'\r=1+1"'],
    ['\n=1+1', '"\'\n=1+1"'],
    // The marker has to end up inside the CSV quotes.
    ['=WEBSERVICE("http://x/")', '"\'=WEBSERVICE(""http://x/"")"'],
  ])('neutralizes the formula in hive name %j', async (hive, cell) => {
    const csv = await exportCsv(statistics({ hive }));
    expect(csv.endsWith(`\n${cell}${ROW_REST}`)).toBe(true);
  });

  it.each([
    ['a,=1+1', '"a,=1+1"'],
    // Spreadsheets in many European locales split on semicolons.
    ['a;=1+1', '"a;=1+1"'],
    ['a\t=1+1', '"a\t=1+1"'],
    ['a\r=1+1', '"a\r=1+1"'],
    ['a\n=1+1', '"a\n=1+1"'],
    ['The "A" Hive', '"The ""A"" Hive"'],
  ])('keeps hive name %j in a single cell', async (hive, cell) => {
    const csv = await exportCsv(statistics({ hive }));
    expect(csv.endsWith(`\n${cell}${ROW_REST}`)).toBe(true);
  });

  it.each([
    ['x,=1+1,y', '"Apiary Report - x,=1+1,y"'],
    ['x;=1+1;y', '"Apiary Report - x;=1+1;y"'],
    ['x\n=1+1', '"Apiary Report - x\n=1+1"'],
    ['Backyard', 'Apiary Report - Backyard'],
  ])('keeps apiary name %j inside the title cell', async (apiary, cell) => {
    const csv = await exportCsv(statistics({ apiary }));
    expect(csv.startsWith(`${cell}\nPeriod: `)).toBe(true);
  });

  it('leaves ordinary names and negative numbers unchanged', async () => {
    const csv = await exportCsv(statistics({ hive: 'Hive=A-1' }, -1.5));
    expect(csv.endsWith('\nHive=A-1,-1.5,0,N/A,N/A')).toBe(true);
  });
});
