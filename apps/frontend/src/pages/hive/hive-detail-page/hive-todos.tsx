import { useTranslation } from 'react-i18next';
import { ListTodo } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useTodos } from '@/api/hooks/useTodos';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { TodoQuickAdd, TodoList } from '@/pages/todo';

interface HiveTodosProps {
  hiveId: string;
  apiaryId?: string | null;
}

export const HiveTodos = ({ hiveId, apiaryId }: HiveTodosProps) => {
  const { t } = useTranslation('todo');
  const { data } = useTodos();
  const { canEdit } = useApiaryPermission(apiaryId);

  // Only this hive's open todos. Apiary-general (unassigned) todos live on the
  // dashboard and the /todos page, not on individual hive pages.
  const hiveTodos = (data ?? []).filter(
    todo => todo.hiveId === hiveId && !todo.completed,
  );

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <ListTodo className="size-4" />
          {t('hive.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 space-y-3">
        {canEdit && <TodoQuickAdd hiveId={hiveId} compact />}
        {hiveTodos.length > 0 && <TodoList todos={hiveTodos} hideHive />}
        {/* For editors the input alone already says the list is empty. */}
        {hiveTodos.length === 0 && !canEdit && (
          <p className="text-sm text-muted-foreground">{t('hive.empty')}</p>
        )}
      </CardContent>
    </Card>
  );
};
