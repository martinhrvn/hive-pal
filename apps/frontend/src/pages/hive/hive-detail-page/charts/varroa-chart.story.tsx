import { VarroaChart } from './varroa-chart';

// Actions come from GET /api/actions, which the spec mocks.
export const AllTime = () => (
  <div className="w-[900px] p-4">
    <VarroaChart hiveId="hive-1" period="all" />
  </div>
);
