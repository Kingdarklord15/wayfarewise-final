import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:p-2">Skip to content</a>
      <Navbar />
      <div id="main" className="flex-1">
        <Outlet />
      </div>
    </div>
  );
}
