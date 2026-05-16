import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  RefreshCw, 
  Eye,
  EyeOff,
  User
} from 'lucide-react';
import { useApp } from '../lib/store';

export function AuthView() {
  const navigate = useNavigate();
  const location = useLocation();
  const isLogin = location.pathname === '/login' || location.pathname === '/';
  
  const [phone, setPhone] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [referralCode, setReferralCode] = React.useState('');
  const [withdrawalPin, setWithdrawalPin] = React.useState('');
  const [isForgot, setIsForgot] = React.useState(false);
  const [captchaInput, setCaptchaInput] = React.useState('');
  const [error, setError] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [showWithdrawalPin, setShowWithdrawalPin] = React.useState(false);
  
  const { login, register, forgotPassword, registeredUsers } = useApp();

  const [captchaCode, setCaptchaCode] = React.useState(() => {
    return Math.floor(1000 + Math.random() * 9000).toString();
  });

  const refreshCaptcha = () => {
    setCaptchaCode(Math.floor(1000 + Math.random() * 9000).toString());
    setCaptchaInput('');
  };

  const activeReferrer = React.useMemo(() => {
    if (!referralCode) return null;
    return registeredUsers.find(u => u.referralCode === referralCode);
  }, [referralCode, registeredUsers]);

  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref = params.get('ref') || params.get('invitationCode') || params.get('code');
    if (ref) {
      setReferralCode(ref.trim().toUpperCase());
    }
  }, [location]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (isForgot && captchaInput !== captchaCode) {
      setError('Invalid security verification code');
      refreshCaptcha();
      return;
    }

    setIsLoading(true);
    
    await new Promise(resolve => setTimeout(resolve, 800));
    
    if (isForgot) {
      const res = await forgotPassword(phone, withdrawalPin, password);
      if (!res.success) {
        setError(res.error || 'Enter correct details');
        refreshCaptcha();
        setIsLoading(false);
      } else {
        alert('Password reset successful!');
        setIsForgot(false);
        setPassword('');
        setWithdrawalPin('');
        setIsLoading(false);
        refreshCaptcha();
      }
      return;
    }

    if (isLogin) {
      const res = await login(phone, password);
      if (!res.success) {
        setError(res.error || 'Login failed');
        refreshCaptcha();
        setIsLoading(false);
      } else {
        setIsLoading(false);
        navigate('/dashboard');
      }
    } else {
      const res = await register(phone, password, withdrawalPin, referralCode);
      if (res.success) {
        setError('');
        setPassword('');
        setWithdrawalPin('');
        setIsLoading(false);
        navigate('/login');
      } else {
        setError(res.error || 'Registration failed');
        refreshCaptcha();
        setIsLoading(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F2F2] flex flex-col items-center pb-12 relative">
      {/* Top Banner Section */}
      <div className="w-full h-80 relative overflow-hidden flex items-center justify-center">
        <img 
          src="https://images.unsplash.com/photo-1590080875515-8a3a8dc2fe0a?auto=format&fit=crop&q=80&w=1000" 
          alt="Banner" 
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-white/20"></div>
        
        {/* Language Button */}
        <button className="absolute top-6 right-6 bg-white px-8 py-3 rounded-2xl text-vivo-red font-rounded text-xl shadow-lg border border-gray-100">
          Language
        </button>

        {/* Circular Logo overlay */}
        <div className="absolute -bottom-14 left-1/2 -translate-x-1/2 w-40 h-40 bg-white rounded-full p-6 shadow-2xl z-20 flex items-center justify-center border-4 border-gray-50 text-gray-900">
          <div className="w-full h-full rounded-2xl flex flex-col items-center justify-center overflow-hidden border-4 border-vivo-red relative">
             <div className="absolute top-0 left-0 w-full h-full bg-vivo-red"></div>
             <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-12 bg-white rotate-[-3deg]"></div>
             <span className="relative z-10 text-vivo-red font-black text-3xl italic tracking-tighter">vivo</span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="w-full max-w-md px-6 pt-24">
        <div className="flex justify-between items-end mb-10 px-2 text-gray-900">
          <h1 className="text-3xl font-rounded text-vivo-red">
            {isForgot ? 'Forgot Password' : isLogin ? 'User Login' : 'User Registration'}
          </h1>
          {isForgot && (
            <div className="flex items-center gap-3">
               <div className="bg-vivo-red px-5 py-2 rounded-xl text-white font-mono text-lg font-black tracking-widest shadow-lg select-none">
                {captchaCode}
              </div>
              <button type="button" onClick={refreshCaptcha} className="p-2 text-vivo-red hover:bg-white rounded-full transition-all">
                <RefreshCw size={20} />
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="mb-8 p-6 bg-rose-50 border border-rose-100 rounded-3xl text-vivo-red text-[11px] font-black uppercase tracking-[0.2em] text-center animate-shake">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="bg-white rounded-[24px] border-2 border-vivo-red overflow-hidden flex items-center h-20 shadow-sm group focus-within:ring-2 focus-within:ring-vivo-red/10 transition-all">
            <div className="bg-gray-50 h-full flex items-center px-8 border-r-2 border-gray-100 shrink-0 select-none">
               <span className="text-gray-900 font-bold text-xl tracking-tight">+91</span>
            </div>
            <input 
              type="text" 
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                setPhone(val);
              }}
              placeholder="Enter phone number"
              className="flex-1 bg-transparent border-none outline-none text-gray-900 font-bold placeholder:text-gray-300 text-lg px-8 h-full min-w-0"
              required
            />
          </div>

          <div className="bg-white rounded-[24px] border-2 border-vivo-red overflow-hidden flex items-center h-20 px-8 relative shadow-sm group focus-within:border-vivo-red transition-all">
            <input 
              type={showPassword ? "text" : "password"} 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isForgot ? "New login password" : isLogin ? "Login password" : "Login password"}
              className="flex-1 bg-transparent border-none outline-none text-gray-900 font-bold placeholder:text-gray-300 text-lg"
              required
            />
            <button 
              type="button" 
              onClick={() => setShowPassword(!showPassword)}
              className="text-gray-300 p-2 hover:text-vivo-red transition-all active:scale-90"
            >
              {showPassword ? <EyeOff size={24} /> : <Eye size={24} />}
            </button>
          </div>

          { (isForgot || !isLogin) && (
            <div className="bg-white rounded-[24px] border-2 border-vivo-red overflow-hidden flex items-center h-20 px-8 relative shadow-sm group focus-within:border-vivo-red transition-all">
              <input 
                type={showWithdrawalPin ? "text" : "password"} 
                inputMode="numeric"
                maxLength={6}
                value={withdrawalPin}
                onChange={(e) => setWithdrawalPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Withdrawal password"
                className="flex-1 bg-transparent border-none outline-none text-gray-900 font-bold placeholder:text-gray-300 text-lg"
                required
              />
              <button 
                type="button" 
                onClick={() => setShowWithdrawalPin(!showWithdrawalPin)}
                className="text-gray-300 p-2 hover:text-vivo-red transition-all active:scale-90"
              >
                {showWithdrawalPin ? <EyeOff size={24} /> : <Eye size={24} />}
              </button>
            </div>
          )}

          {isForgot && (
            <div className="bg-white rounded-[24px] border-2 border-vivo-red overflow-hidden flex items-center h-20 px-8 relative shadow-sm">
              <input 
                type="text" 
                value={captchaInput}
                onChange={(e) => setCaptchaInput(e.target.value)}
                placeholder="Security verification code"
                className="flex-1 bg-transparent border-none outline-none text-gray-900 font-bold placeholder:text-gray-300 text-lg"
                required
              />
            </div>
          )}

          {!isLogin && !isForgot && (
            <div className="bg-white rounded-[24px] border-2 border-vivo-red/20 overflow-hidden flex items-center h-20 px-8 relative shadow-sm focus-within:border-vivo-red transition-all">
              <User size={24} className="text-gray-300 mr-6" />
              <input 
                type="text" 
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="Invitation Code"
                className="flex-1 bg-transparent border-none outline-none text-gray-900 font-bold placeholder:text-gray-300 text-lg uppercase"
                required
              />
              {activeReferrer && (
                <div className="absolute right-4 top-1/2 -translate-y-1/2 bg-emerald-50 px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-100">
                  <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                  <span className="text-[10px] font-black text-emerald-600 uppercase tracking-tighter">Valid Code</span>
                </div>
              )}
              {referralCode.toUpperCase() === 'VIVO100' && (
                <div className="absolute right-4 top-1/2 -translate-y-1/2 bg-blue-50 px-3 py-1 rounded-full flex items-center gap-1 border border-blue-100">
                  <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
                  <span className="text-[10px] font-black text-blue-600 uppercase tracking-tighter">System Code</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-4">
            <button 
              type="submit"
              disabled={isLoading}
              className="w-full bg-vivo-red text-white py-6 rounded-[50px] font-serif italic font-bold text-2xl shadow-2xl shadow-vivo-red/30 active:scale-95 transition-all mt-6 flex items-center justify-center gap-4 disabled:opacity-50"
            >
              {isLoading ? <RefreshCw size={28} className="animate-spin" /> : (isForgot ? 'Reset Password' : isLogin ? 'Login' : 'Register')}
            </button>
            
            {isLogin && !isForgot && (
              <button 
                type="button"
                onClick={() => setIsForgot(true)}
                className="text-vivo-red font-black uppercase text-[10px] tracking-[0.2em] self-end mr-4"
              >
                Forgot Password?
              </button>
            )}
          </div>
        </form>

        <div className="mt-10 text-center">
          <button 
            onClick={() => {
              if (isForgot) {
                setIsForgot(false);
                setError('');
                refreshCaptcha();
              } else {
                navigate(isLogin ? '/register' : '/login');
              }
            }}
            className="text-lg font-rounded text-vivo-red hover:opacity-80 transition-all underline underline-offset-8 decoration-vivo-red/20"
          >
            {isForgot ? 'Return to login' : isLogin ? "Create a new account" : "I already have an account"}
          </button>
        </div>
      </div>
    </div>

  );
}
