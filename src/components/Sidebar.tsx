import { 
  LayoutDashboard,
  MessageSquare, 
  FileText, 
  Map, 
  Target,
  GraduationCap, 
  BookOpen, 
  Search, 
  Info, 
  ChevronLeft, 
  ChevronRight, 
  Compass,
  GraduationCap as StudentIcon,
  User as UserIcon,
  Shield,
  Sun,
  Moon
} from "lucide-react";
import Tooltip from "./Tooltip";

interface SidebarProps {
  currentPage: string;
  setCurrentPage: (page: string) => void;
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

export default function Sidebar({
  currentPage,
  setCurrentPage,
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
  theme,
  onToggleTheme
}: SidebarProps) {
  const menuItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, desc: "Personalized candidate hub" },
    { id: "chat", label: "Career Chat", icon: MessageSquare, desc: "Talk with Gemini Career Coach" },
    { id: "resume", label: "Resume Maker & ATS", icon: FileText, desc: "AI Resume Generator & ATS Scanner" },
    { id: "interview", label: "Interview Prep", icon: GraduationCap, desc: "Mock interviews & feedback" },
    { id: "roadmap", label: "Career Roadmaps", icon: Map, desc: "Step-by-step career milestones" },
    { id: "skillgap", label: "Skill Gap Analyzer", icon: Target, desc: "Audit and bridge technical gaps" },
    { id: "learning", label: "Learning Hub", icon: BookOpen, desc: "Curated learning recommendations" },
    { id: "jobs", label: "Job Finder", icon: Search, desc: "Find open IT & AI job listings" },
    { id: "profile", label: "Student Profile", icon: UserIcon, desc: "Manage candidate credentials" },
    { id: "admin", label: "Super Admin", icon: Shield, desc: "Enterprise operations console" },
    { id: "about", label: "About Platform", icon: Info, desc: "Learn more about Nexora AI" },
  ];

  const handleNavigate = (pageId: string) => {
    setCurrentPage(pageId);
    setMobileOpen(false);
  };

  const logoSrc = theme === "dark" ? "/images/favicon_dark.jpg" : "/images/favicon_light.jpg";

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-white dark:bg-[#030712]/90 border-r border-slate-200 dark:border-white/5 backdrop-blur-xl relative transition-colors">
      <div>
        {/* Logo and Brand */}
        <div className={`p-6 border-b border-slate-200 dark:border-white/5 flex items-center ${collapsed ? "justify-center" : "justify-between"}`}>
          {!collapsed && (
            <div 
              onClick={() => handleNavigate("home")} 
              className="flex items-center gap-2.5 cursor-pointer group"
            >
              <div className="relative flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0 overflow-hidden border border-slate-200 dark:border-white/5 shadow-sm">
                <img 
                  src={logoSrc} 
                  alt="Nexora AI" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="font-display font-black text-sm tracking-tight text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                Nexora <span className="bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 bg-clip-text text-transparent font-medium">AI</span>
              </span>
            </div>
          )}
          {collapsed && (
            <div 
              onClick={() => handleNavigate("home")}
              className="relative flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer hover:scale-105 transition-transform overflow-hidden border border-slate-200 dark:border-white/5 shadow-sm"
            >
              <img 
                src={logoSrc} 
                alt="Nexora AI" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          )}
        </div>

        {/* Student/Fresher Badge Indicator */}
        {!collapsed && (
          <div className="px-4 py-3 mx-4 my-4 rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 border border-blue-200 dark:border-blue-500/10 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-400 flex-shrink-0">
              <StudentIcon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400 uppercase font-semibold">Workspace Mode</div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Fresher / Student</div>
            </div>
          </div>
        )}

        {/* Menu Items */}
        <nav className="px-3 py-4 space-y-1">
          {menuItems.map((item) => {
            const isActive = currentPage === item.id;
            const Icon = item.icon;

            const buttonEl = (
              <button
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-xs font-medium transition-all duration-200 cursor-pointer ${
                  isActive 
                    ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 shadow-sm" 
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent"
                }`}
              >
                <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-500 dark:text-slate-400"}`} />
                {!collapsed && (
                  <div className="flex-grow min-w-0">
                    <span className="block truncate font-semibold">{item.label}</span>
                  </div>
                )}
              </button>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.id} content={`${item.label} - ${item.desc}`} position="right">
                  {buttonEl}
                </Tooltip>
              );
            }

            return <div key={item.id}>{buttonEl}</div>;
          })}
        </nav>
      </div>

      {/* Footer Actions: Theme Toggle, Home & Collapse */}
      <div className="p-3 border-t border-slate-200 dark:border-white/5 flex flex-col gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-left text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-all cursor-pointer"
        >
          {theme === "dark" ? (
            <>
              <Sun className="w-4 h-4 flex-shrink-0 text-amber-400" />
              {!collapsed && <span>White Mode</span>}
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 flex-shrink-0 text-indigo-600" />
              {!collapsed && <span>Dark Mode</span>}
            </>
          )}
        </button>

        <button
          onClick={() => handleNavigate("home")}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-all cursor-pointer"
        >
          <Compass className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>Back to Home</span>}
        </button>

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden md:flex items-center justify-center w-full py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.02] dark:hover:bg-white/5 border border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Drawer Slide-over */}
      <div 
        className={`fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm xl:hidden transition-opacity duration-300 ${
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setMobileOpen(false)}
      >
        <div 
          className={`absolute top-0 left-0 bottom-0 w-64 max-w-[80vw] transition-transform duration-300 ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {sidebarContent}
        </div>
      </div>

      {/* Desktop Sidebar */}
      <aside 
        className={`hidden xl:block h-screen sticky top-0 transition-all duration-300 flex-shrink-0 ${
          collapsed ? "w-20" : "w-60"
        }`}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
