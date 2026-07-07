import React from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, MoreHorizontal, PanelRightClose, PanelRightOpen, LogOut, Settings } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";

const TABS = [
  { id: "home", label: "Home" },
  { id: "calendar", label: "Calendar" },
  { id: "tasks", label: "Tasks" },
  { id: "notes", label: "Notes" },
];

const VIEWS = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

export default function TopBar({ title, tab, setTab, view, setView, onPrev, onNext, rightOpen, toggleRight, onOpenSettings }) {
  const { user, logout } = useAuth();
  const initials = (user?.name || user?.email || "U").slice(0, 1).toUpperCase();
  const showNav = tab === "calendar";

  return (
    <header className="h-16 shrink-0 border-b border-ivory-300 bg-ivory-100/85 backdrop-blur-md flex items-center px-6 gap-4 z-30">
      <div className="flex items-center gap-3 min-w-[320px]">
        <div className="font-serif text-2xl tracking-tight text-clay-700" data-testid="brand">
          Calendry
        </div>
        <motion.span
          key={title}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="font-serif text-lg text-clay-600 ml-1"
          data-testid="current-period"
        >
          {title}
        </motion.span>
        {showNav && (
          <div className="flex items-center gap-1 ml-2">
            <button
              onClick={onPrev}
              data-testid="nav-prev"
              className="p-1.5 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors"
              aria-label="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={onNext}
              data-testid="nav-next"
              className="p-1.5 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors"
              aria-label="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Tabs (center) */}
      <div className="flex-1 flex justify-center">
        <div className="bg-white/70 border border-ivory-300 rounded-full p-1 flex gap-1 relative">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              data-testid={`tab-${t.id}`}
              className={`relative px-5 py-1.5 rounded-full text-sm font-medium transition-colors ${
                tab === t.id ? "text-clay-700" : "text-clay-500 hover:text-clay-700"
              }`}
            >
              {tab === t.id && (
                <motion.span
                  layoutId="active-tab"
                  className="absolute inset-0 bg-ivory-100 rounded-full shadow-sm border border-ivory-300"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Right cluster */}
      <div className="flex items-center gap-2 min-w-[280px] justify-end">
        {tab === "calendar" && (
          <div className="bg-white/70 border border-ivory-300 rounded-full p-1 flex gap-1">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                onClick={() => setView(v.id)}
                data-testid={`view-${v.id}`}
                className={`relative px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  view === v.id ? "text-clay-700" : "text-clay-500 hover:text-clay-700"
                }`}
              >
                {view === v.id && (
                  <motion.span
                    layoutId="active-view"
                    className="absolute inset-0 bg-ivory-100 rounded-full border border-ivory-300"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="relative">{v.label}</span>
              </button>
            ))}
          </div>
        )}

        <button
          onClick={toggleRight}
          data-testid="toggle-right-sidebar"
          className="hidden"
          aria-label="Toggle right panel"
        >
          {rightOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
        </button>

        <button
          onClick={onOpenSettings}
          data-testid="open-settings"
          className="p-2 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors"
          aria-label="Settings"
        >
          <Settings className="w-4 h-4" />
        </button>

        <button
          onClick={onOpenSettings}
          data-testid="open-settings"
          className="p-2 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors"
          aria-label="Settings"
        >
          <Settings className="w-4 h-4" />
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              data-testid="account-menu"
              className="flex items-center gap-2 pl-2 pr-3 py-1 rounded-full border border-ivory-300 hover:bg-ivory-200 transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-clay-700 text-ivory-100 flex items-center justify-center text-sm font-serif">
                {initials}
              </span>
              <span className="text-sm text-clay-700 hidden sm:inline max-w-[100px] truncate">
                {user?.name || "Account"}
              </span>
              <MoreHorizontal className="w-3.5 h-3.5 text-clay-500" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-2xl border-ivory-300">
            <div className="px-2 py-2 text-xs text-clay-500 truncate max-w-[240px]">{user?.email}</div>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={logout}
              data-testid="logout-item"
              className="rounded-lg cursor-pointer text-clay-700 focus:bg-ivory-200"
            >
              <LogOut className="w-4 h-4 mr-2" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
