import { useState } from 'react';
import { HiveSelect, type HiveSelectProps } from './hive-select';

export const HiveSelectWithValue = (
  props: Partial<Omit<HiveSelectProps, 'value' | 'onValueChange'>>,
) => {
  const [value, setValue] = useState('');
  return (
    <div className="w-[600px] space-y-4 p-4">
      <HiveSelect
        className="w-full"
        {...props}
        value={value}
        onValueChange={setValue}
      />
      <p data-test="value">{value || 'none'}</p>
    </div>
  );
};
