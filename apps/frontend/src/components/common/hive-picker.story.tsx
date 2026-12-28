import { useState } from 'react';
import { HivePicker } from './hive-picker';
import type { HiveSelectProps } from './hive-select';

export const HivePickerWithValue = (
  props: Partial<Omit<HiveSelectProps, 'value' | 'onValueChange'>>,
) => {
  const [value, setValue] = useState('');
  return (
    <div className="w-[600px] space-y-4 p-4">
      <HivePicker {...props} value={value} onValueChange={setValue} />
      <p data-test="value">{value || 'none'}</p>
    </div>
  );
};
