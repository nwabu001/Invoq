import { Link } from "react-router-dom";
import { LogoMark } from "../components/Logo";

export default function NotFound() {
  return (
    <div className="min-h-screen grid place-items-center px-4 text-center">
      <div>
        <div className="mx-auto w-fit"><LogoMark size={48} /></div>
        <div className="mt-6 font-display text-[56px] leading-none">404</div>
        <p className="mt-3 text-muted">This page doesn’t exist.</p>
        <Link to="/" className="mt-6 btn-primary">Back to Invoq</Link>
      </div>
    </div>
  );
}
