import { useTranslation } from 'react-i18next';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/** Roles an owner can hand out. */
export type SharedRole = 'EDITOR' | 'VIEWER';

type RoleSelectProps = {
  value: string;
  onValueChange: (role: SharedRole) => void;
  disabled?: boolean;
} & Pick<
  React.ComponentProps<typeof SelectTrigger>,
  'id' | 'className' | 'aria-label'
>;

export const RoleSelect = ({
  value,
  onValueChange,
  disabled,
  ...triggerProps
}: RoleSelectProps) => {
  const { t } = useTranslation('apiary');
  return (
    <Select
      value={value}
      onValueChange={role => onValueChange(role as SharedRole)}
      disabled={disabled}
    >
      <SelectTrigger {...triggerProps}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="VIEWER">{t('roles.VIEWER')}</SelectItem>
        <SelectItem value="EDITOR">{t('roles.EDITOR')}</SelectItem>
      </SelectContent>
    </Select>
  );
};
