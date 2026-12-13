import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const PAGE_TITLES = {
  '/': 'Dashboard',
  '/products': 'Products',
  '/inventory': 'Inventory & Stock Movements',
  '/categories': 'Categories',
  '/suppliers': 'Suppliers',
  '/purchases': 'Purchase Orders',
  '/sales': 'Sales & Orders',
  '/reports': 'Reports & Exports',
  '/profile': 'Profile & Security',
};

export default function Navbar({ onOpenSidebar, alertCount = 0 }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const pageTitle =
    PAGE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/products/') ? 'Product Details' : 'StockPilot');

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out of StockPilot');
    navigate('/login');
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
            {pageTitle}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <Link
          to="/inventory?tab=alerts"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
            alertCount > 0
              ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
          title="View stock alerts"
        >
          <Bell className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Alerts</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[11px] font-semibold ${
              alertCount > 0
                ? 'bg-amber-200 text-amber-900'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {alertCount}
          </span>
        </Link>

        <Link
          to="/profile"
          className="hidden sm:flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
        >
          <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <User className="w-4 h-4" />
          </div>
          <div className="text-left leading-tight">
            <p className="text-xs font-semibold text-slate-800">
              {user?.name || 'User'}
            </p>
            <p className="text-[11px] text-slate-500 capitalize">
              {user?.role || 'manager'}
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 transition-colors"
          title="Sign out"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
