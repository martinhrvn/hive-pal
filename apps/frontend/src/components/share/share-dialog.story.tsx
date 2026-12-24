import { ShareResourceType, type ShareLinkResponse } from 'shared-schemas';
import { Toaster } from 'sonner';
import { ShareDialog } from './share-dialog';

const shareLink = {
  id: '11111111-1111-4111-8111-111111111111',
  token: 'abc',
  url: 'https://example.test/s/abc',
  resourceType: ShareResourceType.HARVEST,
  resourceId: '22222222-2222-4222-8222-222222222222',
  createdAt: '2026-07-01T10:00:00.000Z',
} as ShareLinkResponse;

export const Open = () => (
  <>
    <ShareDialog open onOpenChange={() => {}} shareLink={shareLink} />
    <Toaster />
  </>
);
