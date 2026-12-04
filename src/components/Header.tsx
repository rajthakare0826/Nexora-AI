import { useState } from "react";
import { User, LogOut, Menu, X, Compass, MessageSquare, FileText, Map, Sparkles, Info, GraduationCap, Sun, Moon } from "lucide-react";
import { User as FirebaseUser } from "firebase/auth";

interface HeaderProps {
  currentPage: string;
  setCurrentPage: (page: string) => void;
  user: FirebaseUser | null;
  onLogout: () => void;
  onOpenAuth: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

export default function Header({
  currentPage,
  setCurrentPage,
  user,
  onLogout,
  onOpenAuth,
  theme,
  onToggleTheme,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: "home", label: "Home", icon: Compass },
    { id: "chat", label: "AI Career Chat", icon: MessageSquare },
    { id: "features", label: "Features", icon: Sparkles, isScroll: true },
    { id: "resume", label: "Resume Maker & ATS", icon: FileText },
    { id: "interview", label: "Interview Prep", icon: GraduationCap },
    { id: "roadmap", label: "Career Roadmaps", icon: Map },
    { id: "pricing", label: "Pricing", icon: Sparkles, isScroll: true },
    { id: "contact", label: "Contact", icon: Info, isScroll: true },
  ];

  const handleItemClick = (item: typeof navItems[0]) => {
    if (item.isScroll) {
      if (currentPage !== "home") {
        setCurrentPage("home");
        setTimeout(() => {
          const el = document.getElementById(item.id);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }, 150);
      } else {
        const el = document.getElementById(item.id);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    } else {
      setCurrentPage(item.id);
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full glass-panel border-b border-slate-200 dark:border-white/5 px-4 lg:px-8 py-3 backdrop-blur-md">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand Logo */}
        <div 
          onClick={() => {
            setCurrentPage("home");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }} 
          className="flex items-center gap-2.5 cursor-pointer group"
        >
          <div className="relative flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0 overflow-hidden shadow-sm border border-slate-200 dark:border-white/5">
            <img 
              src={theme === "dark" ? "/images/favicon_dark.jpg" : "/images/favicon_light.jpg"}
              alt="Nexora AI" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 rounded-lg bg-slate-900/5 dark:bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          </div>
          <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white">
            Nexora <span className="bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 bg-clip-text text-transparent font-black">AI</span>
          </span>
        </div>
 
         {/* Desktop Navigation */}
         <nav className="hidden xl:flex items-center gap-1">
           {navItems.map((item) => {
             const isActive = currentPage === item.id && !item.isScroll;
             return (
               <button
                 key={item.id}
                 id={`nav-${item.id}`}
                 onClick={() => handleItemClick(item)}
                 className={`relative px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 cursor-pointer ${
                   isActive 
                     ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 shadow-sm border border-blue-200 dark:border-blue-500/20" 
                     : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
                 }`}
               >
                 {item.label}
               </button>
             );
           })}
         </nav>

        {/* Auth / Theme Toggle / Action Button */}
        <div className="hidden xl:flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to White Mode" : "Switch to Dark Mode"}
            title={theme === "dark" ? "Switch to White Mode" : "Switch to Dark Mode"}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all cursor-pointer"
          >
            {theme === "dark" ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>White Mode</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-indigo-600" />
                <span>Dark Mode</span>
              </>
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-slate-100 dark:bg-white/5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/5">
                <div className="w-5 h-5 rounded-full bg-indigo-600 flex items-center justify-center text-xs text-white font-semibold">
                  {user.email?.charAt(0).toUpperCase() || "U"}
                </div>
                <span className="text-xs text-slate-700 dark:text-slate-300 font-mono truncate max-w-[150px]">
                  {user.displayName || user.email}
                </span>
              </div>
              <button
                id="btn-logout"
                onClick={onLogout}
                title="Sign Out"
                className="p-2 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/25 transition-all duration-200 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              id="btn-signin"
              onClick={onOpenAuth}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-sm font-semibold shadow-md shadow-indigo-500/15 hover:shadow-indigo-500/25 transition-all duration-250 hover:translate-y-[-1px] active:translate-y-0 cursor-pointer"
            >
              <User className="w-4 h-4" />
              Sign In
            </button>
          )}
        </div>

        {/* Mobile menu button & theme switch */}
        <div className="xl:hidden flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to White Mode" : "Switch to Dark Mode"}
            className="p-2 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {theme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
          </button>

          {user && (
            <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-sm text-white font-semibold">
              {user.email?.charAt(0).toUpperCase() || "U"}
            </div>
          )}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 focus:outline-none cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden mt-3 px-2 pt-2 pb-4 rounded-xl glass-panel border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col gap-2">
          {navItems.map((item) => {
            const isActive = currentPage === item.id && !item.isScroll;
            return (
              <button
                key={item.id}
                onClick={() => {
                  handleItemClick(item);
                  setMobileMenuOpen(false);
                }}
                className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-left text-sm font-medium transition-all cursor-pointer ${
                  isActive 
                    ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 border-l-3 border-blue-600 dark:border-blue-500 pl-3.5" 
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
                }`}
              >
                <item.icon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                {item.label}
              </button>
            );
          })}
          
          <div className="border-t border-slate-200 dark:border-white/5 mt-2 pt-3">
            {user ? (
              <div className="flex flex-col gap-2.5">
                <div className="text-xs text-slate-600 dark:text-slate-400 font-mono px-4 break-all">
                  Logged in as: {user.email}
                </div>
                <button
                  onClick={() => {
                    onLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center justify-center gap-2 w-full px-4 py-2 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20 text-red-600 dark:text-red-400 text-sm font-semibold border border-red-200 dark:border-red-500/20 transition-all cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  onOpenAuth();
                  setMobileMenuOpen(false);
                }}
                className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-lg shadow-blue-500/10 cursor-pointer transition-all duration-200"
              >
                <User className="w-4 h-4" />
                Sign In
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
