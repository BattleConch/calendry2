import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";

export default function AuthPage({ mode }) {
  const isLogin = mode === "login";
  const { login, register, error, setError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const ok = isLogin
      ? await login(email, password)
      : await register(email, password, name || undefined);
    setBusy(false);
    if (ok) {
      toast.success(isLogin ? "Welcome back" : "Account created");
      nav("/");
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-ivory-100 text-clay-700 relative overflow-hidden">
      {/* Left brand column */}
      <div className="hidden md:flex flex-col justify-between w-1/2 p-14 relative">
        <div className="grain absolute inset-0" />
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="font-serif text-3xl tracking-tight"
        >
          Calendry
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
          className="max-w-md"
        >
          <p className="font-serif text-5xl leading-tight tracking-tight text-clay-700">
            A quieter place<br />for your{" "}
            <span className="italic text-olive-500">days</span>,<br />
            <span className="italic text-clay-600">tasks</span>, and{" "}
            <span className="italic text-clay-500">thoughts</span>.
          </p>
          <p className="mt-6 text-clay-500 leading-relaxed">
            Events, tasks and notes — arranged like a warm, tactile planner. No
            noise. Just the day ahead.
          </p>
        </motion.div>

        <div className="text-xs text-clay-500 tracking-widest uppercase">
          Est. 2026 · Made for makers
        </div>
      </div>

      {/* Right form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <motion.form
          key={mode}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          onSubmit={submit}
          className="w-full max-w-md bg-white/60 backdrop-blur-sm border border-ivory-300 rounded-3xl p-10 shadow-[0_1px_0_rgba(74,63,53,0.04),0_20px_60px_-40px_rgba(74,63,53,0.35)]"
          data-testid="auth-form"
        >
          <div className="md:hidden font-serif text-2xl mb-6">Calendry</div>
          <div className="text-xs uppercase tracking-widest text-clay-500 mb-3">
            {isLogin ? "Welcome back" : "Create account"}
          </div>
          <h2 className="font-serif text-3xl tracking-tight mb-8">
            {isLogin ? "Sign in" : "Get started"}
          </h2>

          <div className="space-y-5">
            {!isLogin && (
              <Field
                label="Name"
                value={name}
                onChange={setName}
                placeholder="Ada Lovelace"
                testid="auth-name"
                name="name"
                autoComplete="name"
              />
            )}
            <Field
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="you@email.com"
              testid="auth-email"
              required
              name="email"
              autoComplete="email"
            />
            <Field
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              testid="auth-password"
              required
              name="password"
              autoComplete={isLogin ? "current-password" : "new-password"}
            />
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-4 text-sm text-[#A35C65] bg-[#F5E4E6]/60 border border-[#F5E4E6] rounded-xl px-3 py-2"
                data-testid="auth-error"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="submit"
            disabled={busy}
            data-testid="auth-submit"
            className="mt-8 w-full rounded-full bg-clay-700 text-ivory-100 py-3.5 font-medium tracking-wide hover:bg-clay-800 active:scale-[0.98] transition-all disabled:opacity-60"
          >
            {busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
          </button>

          <div className="mt-6 text-sm text-clay-500 text-center">
            {isLogin ? (
              <>
                New here?{" "}
                <Link
                  to="/register"
                  className="text-clay-700 hover:underline"
                  data-testid="auth-switch-register"
                >
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <Link
                  to="/login"
                  className="text-clay-700 hover:underline"
                  data-testid="auth-switch-login"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </motion.form>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", placeholder, required, testid, name, autoComplete }) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-widest text-clay-500 mb-2">
        {label}
      </span>
      <input
        type={type}
        name={name}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        data-testid={testid}
        className="w-full bg-transparent border-b border-ivory-300 py-2 text-lg text-clay-700 placeholder:text-clay-400 focus:outline-none focus:border-clay-700 transition-colors"
      />
    </label>
  );
}
