import { UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ApiaryRole } from 'shared-schemas';
import { StatusPill } from '@/components/common/status-pill';

export const RolePill = ({ role }: { role: ApiaryRole }) => {
  const { t } = useTranslation('apiary');
  if (role === 'EDITOR') {
    return (
      <StatusPill tone="info" size="sm">
        <UserPlus aria-hidden />
        {t('roles.EDITOR')}
      </StatusPill>
    );
  }
  return <StatusPill size="sm">{t('roles.VIEWER')}</StatusPill>;
};
