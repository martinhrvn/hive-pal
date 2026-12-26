import { useState } from 'react';
import { addDays } from 'date-fns';
import { useTranslation } from 'react-i18next';
import {
  SPLIT_FOLLOW_UP_DAYS,
  type HiveDetailResponse,
  type SplitHive,
  type SplitQueenSource,
} from 'shared-schemas';
import { getQueenDisplayName } from '@/lib/queen-utils';
import { eventDate, middayOf, toDateInput } from '../colony-wizard/event-date';
import { useSplitFrames } from './use-split-frames';

/** Details of the queen added to the queenless side, if the source adds one. */
const newQueenDetails = (
  source: SplitQueenSource,
  cappedOn: string,
  year: string,
): SplitHive['newQueen'] => {
  if (source === 'QUEEN_CELL' && cappedOn) {
    return { cellCappedAt: middayOf(cappedOn).toISOString() };
  }
  if (source === 'MATED' && year) return { year: Number(year) };
  return undefined;
};

/** The split wizard's state, what follows from it, and the request it makes. */
export const useSplitForm = (hive: HiveDetailResponse) => {
  const { t } = useTranslation(['hive', 'queen']);
  const frames = useSplitFrames(hive.boxes);

  const today = toDateInput(new Date());
  const [dateStr, setDateStr] = useState(today);
  // Until it is edited, the name follows the chosen date.
  const [editedName, setEditedName] = useState<string>();
  const [apiaryId, setApiaryId] = useState(hive.apiaryId ?? '');
  const [queenMoves, setQueenMoves] = useState(false);
  const [queenSource, setQueenSource] =
    useState<SplitQueenSource>('RAISES_OWN');
  const [cellCappedOn, setCellCappedOn] = useState('');
  const [queenYear, setQueenYear] = useState(() => today.slice(0, 4));
  // Until it is edited, the reminder follows the queen source.
  const [editedFollowUp, setEditedFollowUp] = useState<number>();
  const [notes, setNotes] = useState('');

  const name =
    editedName ??
    `${hive.name} · ${t('hive:split.suggestedNameSuffix')} ${dateStr}`;
  const newHiveName = name.trim();
  const followUpDays = editedFollowUp ?? SPLIT_FOLLOW_UP_DAYS[queenSource];
  const queenYearValid = queenYear === '' || /^(19|20)\d\d$/.test(queenYear);

  const toRequest = (): SplitHive => ({
    date: eventDate(dateStr).toISOString(),
    newHiveName,
    apiaryId: apiaryId || undefined,
    framesMoved: frames.framesMoved,
    queenDisposition: queenMoves ? 'MOVED_TO_NEW' : 'STAYED_WITH_SOURCE',
    queenSource,
    newQueen: newQueenDetails(queenSource, cellCappedOn, queenYear),
    followUpDays,
    notes: notes.trim() || undefined,
  });

  return {
    today,
    frames,
    dateStr,
    setDateStr,
    name,
    setEditedName,
    newHiveName,
    apiaryId,
    setApiaryId,
    oldQueenName: hive.activeQueen
      ? getQueenDisplayName((key, opts) => t(key, opts), hive.activeQueen)
      : undefined,
    queenMoves,
    setQueenMoves,
    /** The hive that needs a new queen. */
    queenlessName: queenMoves ? hive.name : newHiveName,
    queenSource,
    setQueenSource,
    cellCappedOn,
    setCellCappedOn,
    queenYear,
    setQueenYear,
    followUpDays,
    followUpDate: addDays(middayOf(dateStr), followUpDays),
    setEditedFollowUp,
    notes,
    setNotes,
    /** Whether each step is complete enough to move on. */
    stepValid: [
      frames.total > 0 && newHiveName.length > 0,
      queenSource !== 'MATED' || queenYearValid,
    ],
    toRequest,
  };
};

export type SplitForm = ReturnType<typeof useSplitForm>;
