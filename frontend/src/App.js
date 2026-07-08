import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth";
import { TagsProvider } from "@/lib/tags";
import AuthPage from "@/pages/AuthPage";
import CalendarApp from "@/pages/CalendarApp";
import { Toaster } from "@/components/ui/sonner";
import "@/App.css";

function Protected({ children }) {
  const { user } = useAuth();
  if (user === null) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-ivory-100 text-clay-500 font-serif text-2xl">
        Calendry
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AuthOnly({ children }) {
  const { user } = useAuth();
  if (user) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <TagsProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              <AuthOnly>
                <AuthPage mode="login" />
              </AuthOnly>
            }
          />
          <Route
            path="/register"
            element={
              <AuthOnly>
                <AuthPage mode="register" />
              </AuthOnly>
            }
          />
          <Route
            path="/*"
            element={
              <Protected>
                <CalendarApp />
              </Protected>
            }
          />
        </Routes>
      </BrowserRouter>
      <Toaster richColors position="top-right" />
      </TagsProvider>
    </AuthProvider>
  );
}
