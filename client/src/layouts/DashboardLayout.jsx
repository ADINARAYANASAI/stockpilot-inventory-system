import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';
import { getStockAlerts } from '../services/inventoryService';

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchAlerts = async () => {
      try {
        const data = await getStockAlerts();
        if (active) {
          setAlertCount(data?.counts?.totalAlerts || 0);
        }
      } catch {
        // Ignore silent header poll error
      }
    };
    fetchAlerts();

    const handleRefresh = () => fetchAlerts();
    window.addEventListener('stockpilot:stock-updated', handleRefresh);
    return () => {
      active = false;
      window.removeEventListener('stockpilot:stock-updated', handleRefresh);
    };
  }, []);

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          onOpenSidebar={() => setMobileOpen(true)}
          alertCount={alertCount}
        />
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
