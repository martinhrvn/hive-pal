import type { Box } from 'shared-schemas';
import {
  BoxDrawing,
  HiveStack,
  NoBoxes,
  StackArrow,
  StackPair,
} from '../colony-wizard/hive-stack';

interface StackedHive {
  name: string;
  boxes: Box[];
}

interface CombineStacksProps {
  absorbed: StackedHive;
  survivor: StackedHive;
  moveBoxes: boolean;
}

const topFirst = (boxes: Box[]) =>
  [...boxes].sort((a, b) => b.position - a.position);

/** Both hives as they will stand after the combine. */
export const CombineStacks = ({
  absorbed,
  survivor,
  moveBoxes,
}: CombineStacksProps) => {
  // Moved boxes keep their order and go on top of the surviving hive's.
  const moved = moveBoxes ? topFirst(absorbed.boxes) : [];
  const left = moveBoxes ? [] : topFirst(absorbed.boxes);
  const kept = topFirst(survivor.boxes);

  return (
    <StackPair>
      <HiveStack name={absorbed.name}>
        <Boxes boxes={left} />
        {left.length === 0 ? <NoBoxes /> : null}
      </HiveStack>
      <StackArrow className={moved.length > 0 ? undefined : 'invisible'} />
      <HiveStack name={survivor.name}>
        <Boxes boxes={moved} badge="+" />
        <Boxes boxes={kept} />
        {moved.length + kept.length === 0 ? <NoBoxes /> : null}
      </HiveStack>
    </StackPair>
  );
};

const Boxes = ({ boxes, badge }: { boxes: Box[]; badge?: string }) =>
  boxes.map(box => (
    <BoxDrawing key={box.id ?? box.position} box={box} badge={badge} />
  ));
