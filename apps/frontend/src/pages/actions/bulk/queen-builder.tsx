import { useImperativeHandle, type Ref } from 'react';
import { useForm, FormProvider, Controller } from 'react-hook-form';
import { CalendarIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { useDateFormat } from '@/hooks/use-date-format';
import { QUEEN_STATUSES, queenStatusLabelKey } from '@/lib/queen-utils';
import type { BulkQueenPayload, StagedItem } from './types';
import type { BuilderHandle } from './action-builder';

const colorOptions = ['blue', 'white', 'yellow', 'red', 'green'] as const;

interface QueenBuilderForm {
  year: number;
  color: string;
  marking: string;
  clipped: boolean;
  source: string;
  status: BulkQueenPayload['status'];
  installedAt: Date;
  replacedAt: Date | null;
}

const buildDefaults = (date: Date): QueenBuilderForm => ({
  year: new Date().getFullYear(),
  color: '',
  marking: '',
  clipped: false,
  source: '',
  status: 'ACTIVE',
  installedAt: date,
  replacedAt: null,
});

interface QueenBuilderProps {
  /** Default installation date, taken from the shell's batch date. */
  defaultDate: Date;
  ref?: Ref<BuilderHandle>;
}

export const QueenBuilder = ({ defaultDate, ref }: QueenBuilderProps) => {
  const { t } = useTranslation('queen');
  const { formatDate } = useDateFormat();
  const form = useForm<QueenBuilderForm>({
    defaultValues: buildDefaults(defaultDate),
  });

  useImperativeHandle(ref, () => ({
    buildItems: (hives, date) => {
      const v = form.getValues();
      if (!v.year) return [];
      return hives.map((hive): StagedItem => ({
        kind: 'queen',
        id: `${hive.id}-queen-${Date.now()}-${Math.random()}`,
        hiveId: hive.id,
        hiveName: hive.name,
        date,
        queen: {
          year: v.year,
          color: v.color || null,
          marking: v.marking || null,
          clipped: v.clipped,
          source: v.source || null,
          status: v.status,
          installedAt: v.installedAt ?? date,
          replacedAt: v.replacedAt,
        },
      }));
    },
    reset: () => form.reset(buildDefaults(defaultDate)),
    itemCount: () => (form.getValues().year ? 1 : 0),
  }));

  return (
    <FormProvider {...form}>
      <Form {...form}>
        <form
          onSubmit={e => e.preventDefault()}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <FormField
            control={form.control}
            name="year"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('fields.year')}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    {...field}
                    value={field.value || ''}
                    onChange={e =>
                      field.onChange(
                        e.target.value ? Number(e.target.value) : 0,
                      )
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="color"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('fields.color')}</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t('form.pickColor')} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {colorOptions.map(color => (
                      <SelectItem key={color} value={color}>
                        {t(`colors.${color}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="marking"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('fields.marking')}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="clipped"
            render={({ field }) => (
              <FormItem className="flex items-center gap-2 sm:h-9 sm:self-end">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={checked =>
                      field.onChange(checked === true)
                    }
                  />
                </FormControl>
                <FormLabel>{t('fields.clipped')}</FormLabel>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="source"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('fields.source')}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('fields.status')}</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {QUEEN_STATUSES.map(s => (
                      <SelectItem key={s} value={s}>
                        {t(queenStatusLabelKey(s))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <Controller
            control={form.control}
            name="installedAt"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>{t('fields.installedAt')}</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          'w-full pl-3 text-left font-normal',
                          !field.value && 'text-muted-foreground',
                        )}
                      >
                        {field.value ? (
                          formatDate(field.value)
                        ) : (
                          <span>{t('form.pickDate')}</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={d => d && field.onChange(d)}
                      autoFocus
                    />
                  </PopoverContent>
                </Popover>
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormProvider>
  );
};
