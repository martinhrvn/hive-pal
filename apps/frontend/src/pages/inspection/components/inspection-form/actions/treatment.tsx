import { useTranslation } from 'react-i18next';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useId, useState } from 'react';
import { endOfDay } from 'date-fns';
import { Link } from 'react-router';
import NumericInputField from '@/components/common/numeric-input-field.tsx';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TEST_SELECTORS } from '@/utils/test-selectors.ts';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { DatePickerPopover } from '@/components/common/date-picker-popover';
import { useDateFormat } from '@/hooks/use-date-format';
import { useUnitFormat } from '@/hooks/use-unit-format';
import { useTreatmentProducts } from '@/api/hooks';
import {
  parseVolume,
  parseMass,
  formatTreatmentQuantity,
  getTreatmentDisplayUnit,
  toTreatmentDisplayQuantity,
} from '@/utils/unit-conversion';
import {
  endsBeforeStart,
  TREATMENT_UNITS,
  type TreatmentProduct,
} from 'shared-schemas';
import { cn } from '@/lib/utils';
import { treatmentEfficacyLabel } from '@/lib/varroa';
import { ActionViewRenderer } from './action-view-container';
import {
  type TreatmentEfficacy,
  TreatmentEfficacyFields,
} from './treatment-efficacy-fields';
import {
  type TreatmentRecord,
  TreatmentRecordFields,
} from './treatment-record-fields';

export type TreatmentActionType = {
  type: 'TREATMENT';
  treatmentType: string;
  productId?: string | null;
  amount: number | null;
  unit: string;
  notes?: string;
  /** Free text of older records; replaced by endDate once that is set. */
  duration?: string | null;
  endDate?: string | null;
  batchNumber?: string | null;
  supplier?: string | null;
  prescriptionNumber?: string | null;
  prescribingVet?: string | null;
  miteCountMethod?: string | null;
  miteCountBefore?: number | null;
  miteCountAfter?: number | null;
  miteSampleSize?: number | null;
};

type TreatmentActionProps = {
  action?: TreatmentActionType;
  /** When the treatment starts; it cannot end before this. */
  date?: Date;
  onSave: (action: TreatmentActionType) => void;
  onRemove: (action: 'TREATMENT') => void;
};

const OTHER = 'OTHER';

/** The linked product, else the one with the same name, else free text. */
const initialProductId = (
  action: TreatmentActionType | undefined,
  products: TreatmentProduct[] | undefined,
): string => {
  if (action?.productId) return action.productId;
  if (!action?.treatmentType) return '';
  return products?.find(p => p.name === action.treatmentType)?.id ?? OTHER;
};

export const TreatmentForm: React.FC<TreatmentActionProps> = ({
  action,
  date,
  onSave,
}) => {
  const { t } = useTranslation('inspection');
  const { unitPreference } = useUnitFormat();
  const { data: products } = useTreatmentProducts();
  const id = useId();

  // The user's pick; until there is one, the selection follows the action and
  // the catalog, which may load after the form.
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [customProductName, setCustomProductName] = useState<string>(
    action?.productId ? '' : (action?.treatmentType ?? ''),
  );
  const selectedId = pickedId ?? initialProductId(action, products);
  const [unit, setUnit] = useState<string>(action?.unit ?? 'ml');
  // What the user typed, in the display unit; undefined while untouched.
  const [typedAmount, setTypedAmount] = useState<number | null | undefined>();
  const [notes, setNotes] = useState<string>(action?.notes ?? '');
  const [endDate, setEndDate] = useState<Date | undefined>(() =>
    action?.endDate ? new Date(action.endDate) : undefined,
  );
  const [record, setRecord] = useState<TreatmentRecord>({
    batchNumber: action?.batchNumber ?? '',
    supplier: action?.supplier ?? '',
    prescriptionNumber: action?.prescriptionNumber ?? '',
    prescribingVet: action?.prescribingVet ?? '',
  });
  const [efficacy, setEfficacy] = useState<TreatmentEfficacy>({
    method: action?.miteCountMethod ?? '',
    before: action?.miteCountBefore ?? null,
    after: action?.miteCountAfter ?? null,
    sampleSize: action?.miteSampleSize ?? null,
  });

  const selectedProduct = products?.find(p => p.id === selectedId);
  const isOther = selectedId === OTHER;
  // Linked to a product this user can't see: deleted, or another member's.
  const isUnlisted =
    !isOther && !selectedProduct && selectedId === action?.productId;
  const displayUnit = getTreatmentDisplayUnit(unit, unitPreference);
  const initialAmount =
    action?.amount == null
      ? 1
      : toTreatmentDisplayQuantity(action.amount, action.unit, unitPreference);
  const amount = typedAmount === undefined ? initialAmount : typedAmount;

  const handleProductChange = (value: string) => {
    setPickedId(value);
    if (value === OTHER) return;
    const product = products?.find(p => p.id === value);
    if (product?.defaultUnit) setUnit(product.defaultUnit);
    setCustomProductName('');
  };

  const handleSave = () => {
    const linkedName = isUnlisted
      ? action?.treatmentType
      : selectedProduct?.name;

    // An untouched amount is saved as it was, without a rounding round trip.
    let apiAmount = amount;
    if (
      typedAmount === undefined &&
      action?.amount != null &&
      unit === action.unit
    ) {
      apiAmount = action.amount;
    } else if (amount !== null && unitPreference === 'imperial') {
      if (unit === 'ml') {
        apiAmount = parseVolume(amount, 'fl oz', unitPreference) * 1000;
      } else if (unit === 'g') {
        apiAmount = parseMass(amount, 'oz', unitPreference);
      }
    }

    onSave({
      type: 'TREATMENT',
      treatmentType: isOther ? customProductName : (linkedName ?? ''),
      productId: isOther ? null : selectedId,
      amount: apiAmount,
      unit,
      notes: notes.trim() || undefined,
      duration: endDate ? null : action?.duration,
      endDate: endDate?.toISOString() ?? null,
      batchNumber: record.batchNumber.trim() || null,
      supplier: record.supplier.trim() || null,
      prescriptionNumber: record.prescriptionNumber.trim() || null,
      prescribingVet: record.prescribingVet.trim() || null,
      miteCountMethod: efficacy.method || null,
      miteCountBefore: efficacy.before,
      miteCountAfter: efficacy.after,
      miteSampleSize: efficacy.sampleSize,
    });
  };

  const isEndTooEarly = Boolean(date && endsBeforeStart({ date, endDate }));
  const isValid =
    !isEndTooEarly &&
    Boolean(
      isOther ? customProductName.trim() : (selectedProduct ?? isUnlisted),
    ) &&
    amount !== null &&
    amount > 0;

  return (
    <div
      className="grid grid-cols-2 gap-4 mt-5"
      data-test={TEST_SELECTORS.TREATMENT_FORM}
    >
      <h3 className="col-span-2 text-lg font-bold">
        {t('inspection:form.actions.treatment_section.title')}
      </h3>

      {/* Product Selector (catalog: built-ins + custom) */}
      <div className="col-span-2 lg:col-span-1 flex flex-col gap-4">
        <label htmlFor={`${id}-treatment-type`}>
          {t('inspection:form.actions.treatment_section.treatmentType')}
        </label>
        <Select value={selectedId} onValueChange={handleProductChange}>
          <SelectTrigger
            id={`${id}-treatment-type`}
            className="w-full"
            data-test="treatment-product-select"
          >
            <SelectValue
              placeholder={t(
                'inspection:form.actions.treatment_section.selectTreatmentType',
              )}
            />
          </SelectTrigger>
          <SelectContent>
            {isUnlisted && action && (
              <SelectItem value={selectedId}>{action.treatmentType}</SelectItem>
            )}
            {products?.map(p => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
            <SelectItem value={OTHER}>
              {t('inspection:form.actions.treatment_section.other')}
            </SelectItem>
          </SelectContent>
        </Select>
        <Link
          to="/treatment-products"
          className="text-xs text-muted-foreground underline"
        >
          {t('inspection:form.actions.treatment_section.manageProducts')}
        </Link>
      </div>

      {/* Custom Product Name (OTHER) */}
      {isOther && (
        <div className="col-span-2 lg:col-span-1 flex flex-col gap-4">
          <label htmlFor={`${id}-custom-product`}>
            {t('inspection:form.actions.treatment_section.productName')}
          </label>
          <Input
            id={`${id}-custom-product`}
            placeholder={t(
              'inspection:form.actions.treatment_section.productNamePlaceholder',
            )}
            value={customProductName}
            onChange={e => {
              setPickedId(OTHER);
              setCustomProductName(e.target.value);
            }}
          />
        </div>
      )}

      {/* Unit Selector */}
      <div className="col-span-2 lg:col-span-1 flex flex-col gap-4">
        <label htmlFor={`${id}-unit`}>
          {t('inspection:form.actions.treatment_section.unit')}
        </label>
        <Select value={unit} onValueChange={setUnit}>
          <SelectTrigger id={`${id}-unit`} className="w-full">
            <SelectValue
              placeholder={t(
                'inspection:form.actions.treatment_section.selectUnit',
              )}
            >
              {displayUnit}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {TREATMENT_UNITS.map(u => (
              <SelectItem key={u} value={u}>
                {getTreatmentDisplayUnit(u, unitPreference)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Amount */}
      <div className="col-span-2 lg:col-span-1 flex flex-col gap-4">
        <label htmlFor={`${id}-amount`}>
          {t('inspection:form.actions.treatment_section.amount')}
        </label>
        <NumericInputField
          id={`${id}-amount`}
          step={unit === 'pcs' || unitPreference === 'imperial' ? 1 : 5}
          decimalPlaces={unit === 'pcs' ? 0 : 1}
          min={0}
          value={amount}
          onChange={setTypedAmount}
          unit={displayUnit}
        />
      </div>

      {/* End date (optional) */}
      <div className="col-span-2 lg:col-span-1 flex flex-col gap-4">
        <label htmlFor={`${id}-end-date`}>
          {t('inspection:form.actions.treatment_section.endDate')}
        </label>
        {/* The picked day counts in full, so withdrawal is never cut short. */}
        <DatePickerPopover
          id={`${id}-end-date`}
          date={endDate}
          onDateChange={day => setEndDate(day && endOfDay(day))}
          minDate={date}
          aria-invalid={isEndTooEarly}
          aria-describedby={`${id}-end-date-hint`}
          placeholder={
            action?.duration ??
            t('inspection:form.actions.treatment_section.endDatePlaceholder')
          }
        />
        <p
          id={`${id}-end-date-hint`}
          className={cn(
            'text-xs',
            isEndTooEarly ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {isEndTooEarly
            ? t('inspection:form.actions.treatment_section.endBeforeStart')
            : t('inspection:form.actions.treatment_section.endDateHint')}
        </p>
      </div>

      {/* Veterinary record (optional) */}
      <div className="col-span-2">
        <TreatmentRecordFields value={record} onChange={setRecord} />
      </div>

      {/* Efficacy (optional) */}
      <div className="col-span-2">
        <TreatmentEfficacyFields value={efficacy} onChange={setEfficacy} />
      </div>

      {/* Notes */}
      <div className="col-span-2 flex flex-col gap-4">
        <label htmlFor={`${id}-notes`}>
          {t('inspection:form.actions.treatment_section.notesOptional')}
        </label>
        <Textarea
          id={`${id}-notes`}
          placeholder={t(
            'inspection:form.actions.treatment_section.notesPlaceholder',
          )}
          value={notes}
          onChange={e => setNotes(e.target.value)}
          data-test={TEST_SELECTORS.TREATMENT_NOTES}
        />
      </div>

      <div className="col-span-2 flex justify-end">
        <Button
          type="button"
          onClick={handleSave}
          disabled={!isValid}
          data-test="treatment-save"
        >
          {t('inspection:form.actions.save')}
        </Button>
      </div>
    </div>
  );
};

export const TreatmentView: React.FC<TreatmentActionProps> = ({
  action,
  date,
  onSave,
  onRemove,
}) => {
  const { t } = useTranslation('inspection');
  const [isEditing, setIsEditing] = useState(false);
  const { formatDate } = useDateFormat();
  const { unitPreference } = useUnitFormat();

  if (!action) {
    return null;
  }

  const treatmentLabel = action.treatmentType;

  const getDisplayValue = () => {
    if (action.amount === null || action.amount === undefined) {
      return null;
    }
    return formatTreatmentQuantity(action.amount, action.unit, unitPreference)
      .label;
  };

  const displayValue = getDisplayValue();
  const efficacy = treatmentEfficacyLabel(action, t);

  const handleSave = (updatedAction: TreatmentActionType) => {
    onSave(updatedAction);
    setIsEditing(false);
  };

  return isEditing ? (
    <TreatmentForm
      action={action}
      date={date}
      onSave={handleSave}
      onRemove={onRemove}
    />
  ) : (
    <ActionViewRenderer
      title={t('inspection:form.actions.treatment_section.title')}
      badges={
        <>
          <Badge>{treatmentLabel}</Badge>
          {displayValue && <span>{displayValue}</span>}
          {action.endDate && (
            <span data-test="treatment-end">
              {t('actionsCard.treatmentUntil', {
                date: formatDate(action.endDate),
              })}
            </span>
          )}
          {date && endsBeforeStart({ date, endDate: action.endDate }) && (
            <span role="alert" className="text-sm text-destructive">
              {t('inspection:form.actions.treatment_section.endBeforeStart')}
            </span>
          )}
          {efficacy && (
            <Badge variant="secondary" data-test="treatment-efficacy">
              {efficacy}
            </Badge>
          )}
        </>
      }
      notes={action.notes}
      onEdit={() => setIsEditing(true)}
      onRemove={() => onRemove('TREATMENT')}
      data-test={TEST_SELECTORS.TREATMENT_VIEW}
    />
  );
};
