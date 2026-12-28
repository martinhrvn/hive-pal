import type { QueenResponse } from 'shared-schemas';
import { QueenTransferDialog } from './queen-transfer-dialog';

export const OpenTransferDialog = ({ queen }: { queen: QueenResponse }) => (
  <QueenTransferDialog queen={queen} open onOpenChange={() => {}} />
);
