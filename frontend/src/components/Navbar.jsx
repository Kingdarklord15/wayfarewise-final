import { LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="8" fill="#10292E" /><path d="M16 6c-4.4 0-8 3.4-8 7.7C8 19.5 16 26 16 26s8-6.5 8-12.3C24 9.4 20.4 6 16 6z" fill="#E89B0C" /><circle cx="16" cy="13.5" r="3" fill="#10292E" /></svg>
      <span className="font-display text-xl font-extrabold">WayfareWise</span>
    </Link>
  );
}

const linkClass = ({ isActive }) => `rounded-lg px-3 py-2 font-bold ${isActive ? "bg-paper text-ink" : "text-ink-soft hover:text-ink"}`;

export default function Navbar() {
  const { isAuthed, user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const links = (
    <>
      <NavLink to="/planner" className={linkClass} onClick={() => setOpen(false)}>Planner</NavLink>
      {isAuthed && <NavLink to="/dashboard" className={linkClass} onClick={() => setOpen(false)}>My trips</NavLink>}
    </>
  );

  return (
    <header className="sticky top-0 z-[60] border-b border-line bg-white/95 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-6">
          <Logo />
          <div className="hidden items-center gap-1 md:flex">{links}</div>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          {isAuthed ? (
            <>
              <span className="text-ink-soft">Hi, {user?.name?.split(" ")[0]}</span>
              <button type="button" className="btn-ghost btn-sm" onClick={() => { logout(); navigate("/"); }}>
                <LogOut className="h-4 w-4" /> Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost btn-sm">Log in</Link>
              <Link to="/signup" className="btn-dark btn-sm">Create account</Link>
            </>
          )}
        </div>
        <button type="button" className="md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}>
          {open ? <X /> : <Menu />}
        </button>
      </nav>
      {open && (
        <div className="flex flex-col gap-1 border-t border-line bg-white p-3 md:hidden">
          {links}
          {isAuthed ? (
            <button type="button" className="btn-ghost mt-2" onClick={() => { logout(); setOpen(false); navigate("/"); }}>Log out</button>
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link to="/login" className="btn-ghost" onClick={() => setOpen(false)}>Log in</Link>
              <Link to="/signup" className="btn-dark" onClick={() => setOpen(false)}>Create account</Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
