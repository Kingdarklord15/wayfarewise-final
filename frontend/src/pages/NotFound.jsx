import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-5 py-24 text-center">
      <h1 className="text-4xl font-extrabold">Off the map</h1>
      <p className="mt-2 text-ink-soft">This page doesn't exist. The planner is a good place to start.</p>
      <Link to="/planner" className="btn-primary mt-6">Open the planner</Link>
    </main>
  );
}
