import { InviteLinksSection } from './sharing/invite-links-section';
import { MembersSection } from './sharing/members-section';

export function SharingTab({ apiaryId }: Readonly<{ apiaryId: string }>) {
  return (
    <div className="space-y-6">
      <InviteLinksSection apiaryId={apiaryId} />
      <MembersSection apiaryId={apiaryId} />
    </div>
  );
}
