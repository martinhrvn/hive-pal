import { MemoryRouter } from 'react-router';
import { AuthContext } from '@/context/auth-context/auth-context';
import { HoneyJarCalculatorPage } from './honey-jar-calculator-page';
import { QueenMarkingColorsPage } from './queen-marking-colors-page';
import { QueenRearingCalendarPage } from './queen-rearing-calendar-page';
import { SplitPlannerPage } from './split-planner-page';
import { VarroaCalculatorPage } from './varroa-calculator-page';
import { WinterFeedCalculatorPage } from './winter-feed-calculator-page';

const inRouter = (page: React.ReactNode) => (
  <MemoryRouter>
    <div className="p-4">{page}</div>
  </MemoryRouter>
);

export const VarroaCalculator = () => inRouter(<VarroaCalculatorPage />);
export const WinterFeed = () => inRouter(<WinterFeedCalculatorPage />);
export const QueenColors = () => inRouter(<QueenMarkingColorsPage />);
export const QueenRearing = () => inRouter(<QueenRearingCalendarPage />);
export const SplitPlanner = () => inRouter(<SplitPlannerPage />);
export const HoneyJars = () => inRouter(<HoneyJarCalculatorPage />);

export const VarroaCalculatorSignedIn = () => (
  <AuthContext.Provider
    value={{
      user: null,
      isLoggedIn: true,
      isSessionVerified: true,
      isLoading: false,
      login: async () => false,
      register: async () => false,
      logout: async () => {},
    }}
  >
    <VarroaCalculator />
  </AuthContext.Provider>
);
