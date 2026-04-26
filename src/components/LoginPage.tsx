import { ArrowRight, BookOpen, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { motion } from 'motion/react';

interface LoginFormState {
  email: string;
  password: string;
}

interface LoginPageProps {
  isSignUp: boolean;
  authError: string | null;
  authLoading: boolean;
  loginForm: LoginFormState;
  showPassword: boolean;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  onToggleSignUp: () => void;
  onTogglePassword: () => void;
  onLoginFormChange: (next: LoginFormState) => void;
}

export default function LoginPage({
  isSignUp,
  authError,
  authLoading,
  loginForm,
  showPassword,
  onSubmit,
  onGoogleLogin,
  onToggleSignUp,
  onTogglePassword,
  onLoginFormChange,
}: LoginPageProps) {
  return (
    <div className="min-h-screen w-full flex flex-col md:flex-row font-sans">
      <div className="hidden md:flex md:w-1/2 bg-gradient-to-br from-indigo-700 via-indigo-800 to-slate-900 p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full opacity-10">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-white rounded-full blur-[120px]"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-400 rounded-full blur-[120px]"></div>
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-12">
            <div className="bg-white/20 backdrop-blur-md p-2.5 rounded-2xl border border-white/20">
              <BookOpen className="text-white w-6 h-6" />
            </div>
            <span className="text-2xl font-black tracking-tight text-white">Trainly</span>
          </div>

          <div className="max-w-md">
            <h1 className="text-5xl lg:text-6xl font-black text-white leading-tight mb-6 tracking-tight">
              Training Management System
            </h1>
            <p className="text-indigo-100 text-xl font-medium leading-relaxed opacity-80">
              Manage and monitor all your training sessions easily with our comprehensive platform.
            </p>
          </div>
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-4">
            <div className="flex -space-x-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="w-10 h-10 rounded-full border-2 border-indigo-700 bg-indigo-100 flex items-center justify-center overflow-hidden">
                  <img src={`https://i.pravatar.cc/100?img=${i + 10}`} alt="User" referrerPolicy="no-referrer" />
                </div>
              ))}
            </div>
            <p className="text-indigo-100 text-sm font-semibold">
              Joined by <span className="text-white">2,000+</span> trainers worldwide
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 bg-slate-50 flex items-center justify-center p-6 sm:p-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-white p-8 sm:p-10 rounded-[2.5rem] shadow-2xl shadow-slate-200/50 border border-slate-100"
        >
          <div className="mb-10">
            <h2 className="text-3xl font-black text-slate-900 mb-2">{isSignUp ? 'Create Account' : 'Welcome'}</h2>
            <p className="text-slate-500 font-medium">{isSignUp ? 'Join our community today' : 'Login to your account'}</p>
          </div>

          {authError && (
            <div className="mb-6 p-4 bg-rose-50 border border-rose-100 text-rose-600 text-sm font-bold rounded-2xl">
              {authError}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2 ml-1">Email Address</label>
              <div className="relative group">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 transition-colors w-5 h-5" />
                <input
                  required
                  type="email"
                  placeholder="Enter your email"
                  value={loginForm.email}
                  onChange={(e) => onLoginFormChange({ ...loginForm, email: e.target.value })}
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2 ml-1">Password</label>
              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 transition-colors w-5 h-5" />
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={loginForm.password}
                  onChange={(e) => onLoginFormChange({ ...loginForm, password: e.target.value })}
                  className="w-full pl-12 pr-12 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium text-slate-900"
                />
                <button
                  type="button"
                  onClick={onTogglePassword}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {!isSignUp && (
              <div className="flex items-center justify-between px-1">
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input type="checkbox" className="w-5 h-5 rounded-lg border-slate-300 text-indigo-600 focus:ring-indigo-500 transition-all cursor-pointer" />
                  <span className="text-sm font-bold text-slate-600 group-hover:text-slate-900 transition-colors">Remember me</span>
                </label>
                <button type="button" className="text-sm font-bold text-indigo-600 hover:text-indigo-700 transition-colors">Forgot password?</button>
              </div>
            )}

            <button
              disabled={authLoading}
              type="submit"
              className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl hover:bg-indigo-600 transition-all shadow-xl shadow-slate-900/10 flex items-center justify-center gap-2 group disabled:opacity-50"
            >
              {authLoading ? 'Processing...' : isSignUp ? 'Sign Up' : 'Login'}
              {!authLoading && <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />}
            </button>

            <div className="relative py-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-100"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-4 text-slate-400 font-bold tracking-widest">or continue with</span>
              </div>
            </div>

            <button
              onClick={onGoogleLogin}
              disabled={authLoading}
              type="button"
              className="w-full py-4 bg-white border border-slate-200 text-slate-700 font-bold rounded-2xl hover:bg-slate-50 transition-all flex items-center justify-center gap-3 shadow-sm disabled:opacity-50"
            >
              <img
                src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/smartlock/google.svg"
                alt="Google"
                className="w-5 h-5"
                referrerPolicy="no-referrer"
              />
              Google Account
            </button>

            <p className="text-center text-slate-500 font-medium text-sm pt-4">
              {isSignUp ? 'Already have an account?' : "Don't have an account?"}
              <button type="button" onClick={onToggleSignUp} className="text-indigo-600 font-bold hover:text-indigo-700 transition-colors ml-1">
                {isSignUp ? 'Login' : 'Sign up'}
              </button>
            </p>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
