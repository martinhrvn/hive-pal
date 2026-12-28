import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthPageHeader } from './auth-page-header';

export const Default = () => (
  <MemoryRouter initialEntries={['/login']}>
    <Routes>
      <Route path="/" element={<p>Main page</p>} />
      <Route
        path="/login"
        element={
          <div className="bg-stone-900">
            <AuthPageHeader title="Login" titleClassName="text-amber-200" />
          </div>
        }
      />
    </Routes>
  </MemoryRouter>
);
