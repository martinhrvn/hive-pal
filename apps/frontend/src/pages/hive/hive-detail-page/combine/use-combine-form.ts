import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  ActiveQueen,
  CombineHivesInput,
  HiveDetailResponse,
  OtherQueenFate,
} from 'shared-schemas';
import { useHivesWithBoxes } from '@/api/hooks';
import { getQueenDisplayName } from '@/lib/queen-utils';
import { eventDate, toDateInput } from '../colony-wizard/event-date';

const COMBINABLE_STATUSES = new Set(['ACTIVE', 'INACTIVE']);

interface QueenChoice {
  id: string;
  name: string;
  hiveName: string;
}

/** The combine wizard's state, what follows from it, and the request it makes. */
export const useCombineForm = (hive: HiveDetailResponse) => {
  const { t } = useTranslation(['hive', 'queen']);

  const today = toDateInput(new Date());
  const [otherHiveId, setOtherHiveId] = useState('');
  const [thisSurvives, setThisSurvives] = useState(true);
  // undefined = not chosen yet: fall back to the surviving hive's queen.
  const [queenChoice, setQueenChoice] = useState<string>();
  const [otherQueenFate, setOtherQueenFate] = useState<OtherQueenFate>('DEAD');
  const [moveBoxes, setMoveBoxes] = useState(true);
  const [dateStr, setDateStr] = useState(today);
  const [notes, setNotes] = useState('');

  const apiaryHives = useHivesWithBoxes(
    { apiaryId: hive.apiaryId ?? undefined, includeInactive: true },
    { enabled: Boolean(hive.apiaryId) },
  );
  const candidates = (apiaryHives.data ?? []).filter(
    h => h.id !== hive.id && COMBINABLE_STATUSES.has(h.status),
  );
  const otherHive = candidates.find(h => h.id === otherHiveId);

  const queenName = (queen: ActiveQueen) =>
    getQueenDisplayName((key, opts) => t(key, opts), queen);

  /** The two hives in their roles, once the other one is chosen. */
  const pair = otherHive
    ? {
        survivor: thisSurvives ? hive : otherHive,
        absorbed: thisSurvives ? otherHive : hive,
      }
    : undefined;

  const queens: QueenChoice[] = pair
    ? [pair.survivor, pair.absorbed].flatMap(h =>
        h.activeQueen
          ? [
              {
                id: h.activeQueen.id,
                name: queenName(h.activeQueen),
                hiveName: h.name,
              },
            ]
          : [],
      )
    : [];
  const keptQueen = queens.find(q => q.id === queenChoice) ?? queens[0];

  const toRequest = (absorbedHiveId: string): CombineHivesInput => ({
    date: eventDate(dateStr).toISOString(),
    absorbedHiveId,
    keptQueenId: keptQueen?.id ?? null,
    otherQueenFate,
    moveBoxes,
    notes: notes.trim() || undefined,
  });

  return {
    today,
    /** The hives to choose from, and how loading them went. */
    candidates,
    candidatesQuery: apiaryHives,
    otherHive,
    setOtherHiveId,
    thisSurvives,
    setThisSurvives,
    pair,
    queens,
    keptQueen,
    setQueenChoice,
    hasOtherQueen: queens.length > 1,
    otherQueenFate,
    setOtherQueenFate,
    moveBoxes,
    setMoveBoxes,
    dateStr,
    setDateStr,
    notes,
    setNotes,
    toRequest,
  };
};

export type CombineForm = ReturnType<typeof useCombineForm>;
export type CombinePair = NonNullable<CombineForm['pair']>;
