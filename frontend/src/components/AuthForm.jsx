import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { errorMessage } from "../services/api";

export default function AuthForm({ mode, onSubmit }) {
  const isSignup = mode === "signup";
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErrors({});
    setMessage("");
    setLoading(true);
    try {
      await onSubmit(isSignup ? form : { email: form.email, password: form.password });
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      setErrors(err.response?.data?.errors || {});
      setMessage(errorMessage(err, isSignup ? "Couldn't create the account." : "Couldn't log in."));
    } finally {
      setLoading(false);
    }
  }

  const field = (key, label, type = "text", autoComplete) => (
    <label className="block">
      <span className="field-label">{label}</span>
      <input
        className={`field ${errors[key] ? "border-sindoor" : ""}`}
        type={type}
        autoComplete={autoComplete}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        aria-invalid={Boolean(errors[key])}
        required
      />
      {errors[key] && <span className="mt-1 block text-sm text-sindoor">{errors[key]}</span>}
    </label>
  );

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-5 py-10">
      <form onSubmit={submit} className="panel w-full space-y-4 p-7 shadow-card" noValidate>
        <div>
          <h1 className="text-3xl font-extrabold">{isSignup ? "Create your account" : "Log in"}</h1>
          <p className="mt-1 text-ink-soft">{isSignup ? "Save plans, favourites and searches across devices." : "Pick up your saved plans where you left them."}</p>
        </div>
        {message && <p className="rounded-xl bg-sindoor-soft p-3 text-sindoor" role="alert">{message}</p>}
        {isSignup && field("name", "Name", "text", "name")}
        {field("email", "Email", "email", "email")}
        {field("password", isSignup ? "Password (8+ characters)" : "Password", "password", isSignup ? "new-password" : "current-password")}
        <button type="submit" disabled={loading} className="btn-dark w-full py-3">
          {loading ? (isSignup ? "Creating account…" : "Logging in…") : isSignup ? "Create account" : "Log in"}
        </button>
        <p className="text-center text-ink-soft">
          {isSignup ? "Already have an account? " : "New to WayfareWise? "}
          <Link to={isSignup ? "/login" : "/signup"} state={location.state} className="font-bold text-peacock underline">
            {isSignup ? "Log in" : "Create an account"}
          </Link>
        </p>
      </form>
    </main>
  );
}
