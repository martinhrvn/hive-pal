import type { ApiaryResponse } from 'shared-schemas';
import { ApiaryVarroaSettings } from './apiary-varroa-settings';

const apiary: ApiaryResponse = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Home',
  country: null,
  settings: { inspectionType: 'data_driven' },
};

export const Defaults = () => (
  <div className="max-w-4xl p-4">
    <ApiaryVarroaSettings apiary={apiary} />
  </div>
);
