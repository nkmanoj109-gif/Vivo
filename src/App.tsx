
import React from 'react';
import { 
  useNavigate, 
  useLocation, 
  Routes, 
  Route, 
  Link, 
  Navigate 
} from 'react-router-dom';
import { 
  LayoutDashboard, 
  Wallet, 
  TrendingUp, 
  Settings,
  Bell,
  Search,
  Sparkles,
  ShieldCheck,
  LogOut,
  Users,
  Globe,
  Lock,
  Share2,
  Headset,
  X,
  MessageCircle,
  User as UserIcon,
  Award,
  Keyboard,
  HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp, safeLocalStorage } from './lib/store';
import { useTranslation } from './lib/translations';
import { AVATAR_PRESETS } from './types';

// Import extracted components
import { AuthView } from './components/Auth';
import { DashboardView } from './components/Dashboard';
import { WalletView } from './components/Wallet';
import { InvestmentsView } from './components/Investments';
import { ReferralView } from './components/Referral';
import { SettingsView } from './components/Settings';
import { MyPlanView } from './components/MyPlan';
import { AdminView } from './components/Admin';
import { WheelSpin } from './components/WheelSpin';
import { WelcomeModal } from './components/WelcomeModal';
import { SplashScreen } from './components/SplashScreen';
import { RedeemBonus } from './components/RedeemBonus';
import { AIAssistantWidget } from './components/AIAssistantWidget';
import { NotificationProvider, NotificationBell } from './components/NotificationCenter';
import { VivoLogo } from './components/VivoLogo';
import { CaptchaJobView } from './components/CaptchaJob';
import { VipView } from './components/Vip';
import { DepositGatewayView } from './components/DepositGateway';

// Navigation Components
function LanguageSelector() {
  const { language, setLanguage } = useApp();
  const [isOpen, setIsOpen] = React.useState(false);

  const languages = ['English', 'Hindi', 'Kannada', 'Telugu', 'Tamil'];

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 px-5 py-2.5 bg-gray-50 border border-gray-100 rounded-[18px] hover:border-vivo-blue/30 transition-all group"
      >
        <Globe size={16} className="text-vivo-blue group-hover:rotate-12 transition-transform" />
        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">{language?.slice(0, 3)}</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div 
              className="fixed inset-0 z-[70]" 
              onClick={() => setIsOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.8, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 10 }}
              className="absolute right-0 mt-3 w-40 bg-white rounded-[28px] shadow-2xl overflow-hidden z-[80] border border-gray-100"
            >
              <div className="p-3 grid grid-cols-1 gap-1">
                {languages.map(lang => (
                  <button
                    key={lang}
                    onClick={() => {
                      setLanguage(lang);
                      setIsOpen(false);
                    }}
                    className={`w-full text-left px-5 py-4 rounded-[18px] text-[10px] font-black uppercase tracking-widest transition-all ${
                      language === lang 
                        ? 'bg-slate-900 text-white shadow-xl' 
                        : 'text-gray-400 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function MobileNavItem({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 transition-all h-full w-full relative ${
        active ? 'text-vivo-yellow' : 'text-gray-400'
      }`}
    >
      <div className={`${active ? 'scale-110' : 'scale-100'} transition-transform`}>
        {icon}
      </div>
      <span className={`text-[9px] font-bold tracking-tight ${active ? 'opacity-100' : 'opacity-60'}`}>{label}</span>
      {active && (
        <div className="absolute bottom-1 w-1 h-1 bg-vivo-yellow rounded-full" />
      )}
    </button>
  );
}

function NavItem({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-5 px-6 py-4 rounded-[28px] transition-all duration-300 group relative border ${
        active 
          ? 'bg-slate-900 text-white border-transparent shadow-xl' 
          : 'bg-white border-gray-100 text-gray-500 hover:text-slate-900 hover:border-slate-900/20'
      }`}
    >
      <div className={`${active ? 'text-white' : 'group-hover:scale-110 transition-transform'}`}>
        {icon}
      </div>
      <span className="text-xs font-black uppercase tracking-[0.2em]">{label}</span>
      {active && (
        <motion.div layoutId="active-indicator" className="ml-auto w-2 h-2 bg-white rounded-full shadow-inner" />
      )}
    </button>
  );
}

import { ErrorBoundary } from './components/ErrorBoundary';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { 
    currentUser, 
    logout,
    language,
    appSettings
  } = useApp();
  const t = useTranslation(language);

  const handleShare = async () => {
    try {
      const inviteDomain = appSettings?.inviteDomain || window.location.origin;
      const shareUrl = currentUser 
        ? `${inviteDomain}/register?ref=${currentUser.referralCode}`
        : `${inviteDomain}/register`;
        
      const shareData = {
        title: 'Vivo Official App',
        text: `Join the Indian No.1 Brand platform and manage your assets! ${currentUser ? `Use my code: ${currentUser.referralCode}` : ''}`,
        url: shareUrl
      };

      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareUrl);
        alert('Invitation link copied to clipboard!');
      }
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  React.useEffect(() => {
    if (currentUser?.isBlocked) {
      logout();
      navigate('/login', { replace: true });
    }
  }, [currentUser, logout, navigate]);

  const [showWelcome, setShowWelcome] = React.useState(false);
  const [showSplash, setShowSplash] = React.useState(false);

  React.useEffect(() => {
    if (currentUser) {
      // Check if splash was already shown in this session OR if app splash was triggered by download
      const splashShown = sessionStorage.getItem(`splash_shown_${currentUser.id}`);
      const appSplashTriggered = safeLocalStorage.getItem('trigger_app_splash');

      if (!splashShown || appSplashTriggered) {
        setShowSplash(true);
        sessionStorage.setItem(`splash_shown_${currentUser.id}`, 'true');
        safeLocalStorage.removeItem('trigger_app_splash');
      }

      // Check if welcome was already shown in this session
      const shownThisSession = sessionStorage.getItem(`welcome_shown_${currentUser.id}`);
      if (!shownThisSession) {
        setShowWelcome(true);
        sessionStorage.setItem(`welcome_shown_${currentUser.id}`, 'true');
      }
    }
  }, [currentUser]);

  React.useEffect(() => {
    if (currentUser && !currentUser.isAdmin && !currentUser.withdrawalPin && location.pathname !== '/settings' && !showSplash && !showWelcome) {
      navigate('/settings?tab=pin', { replace: true });
    }
  }, [currentUser, location.pathname, navigate, showSplash, showWelcome]);

  if (currentUser && (location.pathname === '/login' || location.pathname === '/register')) {
    return <Navigate to="/dashboard" replace />;
  }

  if (!currentUser) {
    return (
      <Routes>
        <Route path="/login" element={<AuthView />} />
        <Route path="/register" element={<AuthView />} />
        <Route path="/" element={<Navigate to={`/login${location.search}${location.hash}`} replace />} />
        <Route path="*" element={<Navigate to={`/login${location.search}${location.hash}`} replace />} />
      </Routes>
    );
  }

  const activeTab = location.pathname.split('/')[1] || 'dashboard';

  return (
    <NotificationProvider>
      <div className="min-h-screen bg-[#F6FBFF] text-gray-900 font-sans flex flex-col lg:flex-row mb-20 lg:mb-0 selection:bg-vivo-blue/10">
      {/* Mobile Top Bar */}
      <header className="lg:hidden h-20 bg-white/80 backdrop-blur-xl border-b border-gray-100 flex items-center justify-between px-6 sticky top-0 z-[60]">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-[#1070F7] rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/10">
            <VivoLogo className="h-6 w-6 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-serif italic font-black text-xl tracking-tighter uppercase text-slate-900 leading-none">Vivo</span>
            <span className="text-[8px] font-black uppercase text-gray-400 tracking-[0.2em]">Excellence Redefined</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={handleShare}
            className="p-2.5 bg-white border border-gray-100 rounded-2xl text-slate-900 hover:bg-slate-900 hover:text-white transition-all shadow-sm"
            title="Share"
          >
            <Share2 size={16} />
          </button>
          <NotificationBell />
          <LanguageSelector />
        </div>
      </header>

      {/* Sidebar for Desktop */}
      <aside className="hidden lg:flex w-72 bg-white border-r border-gray-100 flex-col h-screen sticky top-0">
        <div className="p-10">
          <div className="flex flex-col items-center justify-center mb-12">
            <Link to="/dashboard" className="group flex flex-col items-center gap-4">
              <div className="w-20 h-20 bg-[#1070F7] rounded-[24px] flex items-center justify-center shadow-xl shadow-blue-500/20 group-hover:scale-105 transition-transform duration-500 overflow-hidden">
                <VivoLogo className="h-10 w-10 text-white" />
              </div>
              <div className="text-center">
                <span className="font-serif italic font-black text-3xl tracking-tighter uppercase text-slate-900 block">Vivo</span>
                <span className="text-[10px] font-black uppercase text-gray-300 mt-1 tracking-[0.4em]">Official Platform</span>
              </div>
            </Link>
          </div>

          <nav className="space-y-4">
            <NavItem 
              active={activeTab === 'dashboard'} 
              onClick={() => navigate('/dashboard')} 
              icon={<LayoutDashboard size={20} />} 
              label={t('dashboard')} 
            />
            <NavItem 
              active={activeTab === 'wallet'} 
              onClick={() => navigate('/wallet')} 
              icon={<Wallet size={20} />} 
              label={t('wallet')} 
            />
            <NavItem 
              active={activeTab === 'plans'} 
              onClick={() => navigate('/plans')} 
              icon={<TrendingUp size={20} />} 
              label={t('plans')} 
            />
            <NavItem 
              active={activeTab === 'my-plan'} 
              onClick={() => navigate('/my-plan')} 
              icon={<Award size={20} />} 
              label="My Plan" 
            />
            <NavItem 
              active={activeTab === 'captcha'} 
              onClick={() => navigate('/captcha')} 
              icon={<Keyboard size={20} />} 
              label="Captcha Job" 
            />
            <NavItem 
              active={activeTab === 'referrals'} 
              onClick={() => navigate('/referrals')} 
              icon={<Users size={20} />} 
              label={t('referral')} 
            />
            {currentUser?.isAdmin && (
              <NavItem 
                active={activeTab === 'admin'} 
                onClick={() => navigate('/admin')} 
                icon={<ShieldCheck size={20} />} 
                label="Admin Panel" 
              />
            )}
            <NavItem 
              active={activeTab === 'settings'} 
              onClick={() => navigate('/settings')} 
              icon={<Settings size={20} />} 
              label={t('settings')} 
            />
          </nav>
        </div>

        <div className="mt-auto p-8 space-y-6">
          <button 
            onClick={handleShare}
            className="w-full flex items-center gap-4 px-6 py-4 rounded-[24px] bg-slate-900 text-white hover:bg-slate-800 transition-all shadow-lg text-sm font-black uppercase tracking-widest"
          >
            <Share2 size={20} />
            <span>Invite Friends</span>
          </button>

          <div className="bg-gray-50 border border-gray-100 p-6 rounded-[32px] relative overflow-hidden group">
            <div className="flex items-center gap-3 mb-3 relative z-10">
              <Sparkles className="w-5 h-5 text-slate-900 animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-900">Elite Member</span>
            </div>
            <p className="text-xs text-gray-500 leading-relaxed relative z-10 font-medium">
              Enjoy premium services and exclusive market insights.
            </p>
            <div className="absolute top-0 right-0 w-24 h-24 bg-slate-900/5 blur-3xl -mr-12 -mt-12 group-hover:bg-slate-900/10 transition-colors"></div>
          </div>
          
          <button 
            onClick={() => {
              if (confirm('Are you sure you want to logout?')) {
                logout();
                navigate('/login');
              }
            }}
            className="w-full flex items-center gap-4 px-6 py-4 rounded-[24px] text-gray-400 hover:text-rose-500 hover:bg-rose-50 transition-all text-sm font-black uppercase tracking-widest"
          >
            <LogOut size={20} />
            <span>{t('logout')}</span>
          </button>
        </div>
      </aside>

      {/* Bottom Navigation for Mobile */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 flex items-center justify-around h-20 px-2 z-50">
        <MobileNavItem 
          active={activeTab === 'dashboard'} 
          onClick={() => navigate('/dashboard')} 
          icon={<LayoutDashboard size={24} />} 
          label="Home" 
        />
        <MobileNavItem 
          active={activeTab === 'wallet'} 
          onClick={() => navigate('/wallet')} 
          icon={<Wallet size={24} />} 
          label="Wallet" 
        />
        <MobileNavItem 
          active={activeTab === 'referrals'} 
          onClick={() => navigate('/referrals')} 
          icon={<Share2 size={24} />} 
          label="Team" 
        />
        <MobileNavItem 
          active={activeTab === 'plans'} 
          onClick={() => navigate('/plans')} 
          icon={<TrendingUp size={24} />} 
          label="Devices" 
        />
        <MobileNavItem 
          active={activeTab === 'my-plan'} 
          onClick={() => navigate('/my-plan')} 
          icon={<Award size={24} />} 
          label="My Plan" 
        />
        {currentUser?.isAdmin && (
          <MobileNavItem 
            active={activeTab === 'admin'} 
            onClick={() => navigate('/admin')} 
            icon={<ShieldCheck size={24} />} 
            label="Admin" 
          />
        )}
        <MobileNavItem 
          active={activeTab === 'settings'} 
          onClick={() => navigate('/settings')} 
          icon={<Settings size={24} />} 
          label="My" 
        />
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative bg-[#F6FBFF]">
        <AnimatePresence>
          {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
          {showWelcome && <WelcomeModal onClose={() => setShowWelcome(false)} />}
          
          {currentUser && !currentUser.isAdmin && !currentUser.withdrawalPin && location.pathname !== '/settings' && !showSplash && !showWelcome && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-md flex items-center justify-center p-8"
            >
              <div className="bg-white rounded-[64px] p-12 max-w-lg w-full text-center space-y-10 shadow-2xl border border-gray-100">
                <div className="w-32 h-32 bg-slate-900/10 text-slate-900 rounded-[48px] flex items-center justify-center mx-auto animate-pulse">
                  <Lock size={64} />
                </div>
                <div className="space-y-6">
                  <p className="text-4xl font-serif italic font-black text-gray-900 uppercase tracking-tighter leading-none">Secure Your Account</p>
                  <div className="bg-slate-900/5 py-4 px-8 rounded-full border border-slate-900/10 inline-block">
                    <p className="text-sm font-black text-slate-900 tracking-[0.3em] uppercase">Status: Action Required</p>
                  </div>
                  <p className="text-base text-gray-500 leading-relaxed font-black uppercase tracking-widest">
                    Operational clearance requires a 6-digit cryptographic PIN to authorize capital dispersions.
                  </p>
                </div>
                <button 
                  onClick={() => navigate('/settings?tab=pin')}
                  className="w-full py-6 bg-vivo-blue text-white rounded-[32px] font-black uppercase tracking-[0.3em] shadow-xl hover:scale-[1.03] active:scale-95 transition-all"
                >
                  Establish Security PIN
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {location.pathname === '/dashboard' && (
          <header className="h-24 border-b border-gray-100 flex items-center justify-between px-6 lg:px-12 bg-white/80 backdrop-blur-xl sticky top-0 z-40">
            <div className="flex items-center gap-6 bg-gray-50 border border-gray-100 px-6 py-3 rounded-[24px] w-full max-w-lg group focus-within:border-vivo-blue/50 transition-all shadow-inner">
              <Search size={20} className="text-gray-400 group-focus-within:text-vivo-blue transition-colors" />
              <input 
                type="text" 
                placeholder="Search Strategic Assets..." 
                className="bg-transparent border-none focus:ring-0 text-sm w-full text-gray-900 placeholder:text-gray-300 font-bold tracking-tight"
              />
            </div>

            <div className="flex items-center gap-6 lg:gap-10">
              <button 
                onClick={handleShare}
                className="p-3 bg-white border border-gray-100 rounded-[20px] text-vivo-blue hover:bg-vivo-blue hover:text-white transition-all shadow-sm hidden xl:flex items-center gap-4"
              >
                <Share2 size={20} />
                <span className="text-[10px] font-black uppercase tracking-[0.3em]">Invite</span>
              </button>
              <NotificationBell />
              <div className="flex items-center gap-4 lg:gap-6 pl-8 lg:pl-10 border-l border-gray-100">
                <div className="text-right hidden sm:block">
                  <p className="text-[10px] font-black text-vivo-blue uppercase tracking-[0.3em] opacity-40">Verified Member</p>
                  <p className="text-sm font-serif italic font-black text-gray-900 tracking-widest">{currentUser?.phone}</p>
                </div>
                <button 
                  onClick={() => navigate('/settings?tab=profile')}
                  className="w-12 h-12 rounded-[20px] bg-vivo-blue p-[1px] shadow-lg hover:scale-110 active:scale-95 transition-all text-left group cursor-pointer relative overflow-hidden"
                  id="header-user-avatar-btn"
                  title="Profile Settings"
                >
                  <div className="w-full h-full rounded-[19px] bg-white flex items-center justify-center overflow-hidden">
                    {currentUser?.avatar ? (
                      (() => {
                        const preset = AVATAR_PRESETS.find(p => p.id === currentUser.avatar);
                        return preset ? (
                          <div className={`w-full h-full ${preset.bg} flex items-center justify-center text-xl`}>
                            {preset.icon}
                          </div>
                        ) : (
                          <div className="w-full h-full bg-slate-50 flex items-center justify-center text-gray-400">
                            <UserIcon size={20} className="group-hover:text-vivo-blue transition-colors" />
                          </div>
                        );
                      })()
                    ) : (
                      <div className="w-full h-full bg-slate-50 flex items-center justify-center text-gray-400">
                        <UserIcon size={20} className="group-hover:text-vivo-blue transition-colors" />
                      </div>
                    )}
                  </div>
                </button>
              </div>
            </div>
          </header>
        )}

        <div className="p-6 lg:p-12 max-w-7xl mx-auto min-h-screen">
          <AnimatePresence mode="wait">
            <motion.div 
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <Routes location={location}>
                <Route path="/dashboard" element={<DashboardView />} />
                <Route path="/wallet" element={<WalletView />} />
                <Route path="/deposit" element={<DepositGatewayView />} />
                <Route path="/withdraw" element={<Navigate to="/wallet?tab=withdraw" replace />} />
                <Route path="/bank" element={<Navigate to="/wallet?tab=bank" replace />} />
                <Route path="/plans" element={<InvestmentsView />} />
                <Route path="/investments" element={<Navigate to="/plans" replace />} />
                <Route path="/referrals" element={<ReferralView />} />
                <Route path="/settings" element={<SettingsView />} />
                <Route path="/my-plan" element={<MyPlanView />} />
                <Route path="/captcha" element={<CaptchaJobView />} />
                <Route path="/vip" element={<VipView />} />
                <Route path="/wheel" element={<WheelSpin />} />
                <Route path="/redeem" element={<RedeemBonus />} />
                <Route path="/admin" element={currentUser.isAdmin ? <ErrorBoundary><AdminView /></ErrorBoundary> : <Navigate to="/dashboard" />} />
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="*" element={<div className="p-40 text-center font-serif italic text-4xl text-gray-200 uppercase tracking-[0.5em]">Sector Offline</div>} />
              </Routes>
            </motion.div>
          </AnimatePresence>
          
          <footer className="mt-12 pb-10 border-t border-gray-100 pt-8 text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.5em] text-vivo-blue opacity-80">@Official Platform. Vivo Indian No.1 Brand.</p>
          </footer>
        </div>
      </main>
      <AIAssistantWidget />
    </div>
    </NotificationProvider>
  );
}
