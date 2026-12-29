import React from 'react';
import { AppShell } from './components/AppShell';
import { GlobalModals } from './components/GlobalModals';
import { OceanProvider, useOcean } from './context/OceanContext';
import { AdminLogin } from './pages/AdminLogin';
import { Attendance } from './pages/Attendance';
import { Classes } from './pages/Classes';
import { Dashboard } from './pages/Dashboard';
import { DataManager } from './pages/DataManager';
import { ScheduleAndPEC } from './pages/ScheduleAndPEC';
import { Students } from './pages/Students';

const OceanRouter: React.FC = () => {
  const { session, activePage } = useOcean();

  if (!session) {
    return (
      <>
        <AdminLogin />
        <GlobalModals />
      </>
    );
  }

  let pageView: React.ReactNode = <Dashboard />;
  switch (activePage) {
    case 'dashboard':
      pageView = <Dashboard />;
      break;
    case 'classes':
      pageView = <Classes />;
      break;
    case 'students':
      pageView = <Students />;
      break;
    case 'attendance':
      pageView = <Attendance />;
      break;
    case 'schedule':
      pageView = <ScheduleAndPEC />;
      break;
    case 'data':
      pageView = <DataManager />;
      break;
    default:
      pageView = <Dashboard />;
  }

  return (
    <>
      <AppShell>{pageView}</AppShell>
      <GlobalModals />
    </>
  );
};

export default function App() {
  return (
    <OceanProvider>
      <OceanRouter />
    </OceanProvider>
  );
}
