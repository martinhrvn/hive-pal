import {
  BoxTypeEnum,
  BoxVariantEnum,
  type Box,
  type HiveDetailResponse,
} from 'shared-schemas';
import { BoxBuilder } from './BoxBuilder';
import { BoxConfigurator } from './index';

const box = (position: number, overrides: Partial<Box> = {}): Box => ({
  id: `00000000-0000-4000-8000-00000000000${position}`,
  position,
  type: BoxTypeEnum.BROOD,
  variant: BoxVariantEnum.DADANT,
  frameCount: 10,
  maxFrameCount: 12,
  partitionCount: 0,
  hasExcluder: false,
  winterized: false,
  ...overrides,
});

/** A Dadant hive with two partitions in its brood box and a super on top. */
export const Configurator = () => (
  <div className="p-4">
    <BoxConfigurator
      hive={
        {
          id: '22222222-2222-4222-8222-222222222222',
          name: 'Volk 7',
          apiaryId: '11111111-1111-4111-8111-111111111111',
          boxes: [
            box(0, {
              frameCount: 6,
              partitionCount: 2,
              winterized: true,
              color: '#3b82f6',
            }),
            box(1, {
              type: BoxTypeEnum.HONEY,
              partitionCount: 1,
              hasExcluder: true,
              color: '#eab308',
            }),
          ],
        } as unknown as HiveDetailResponse
      }
    />
  </div>
);

export const Builder = () => (
  <div className="p-4">
    <BoxBuilder />
  </div>
);
