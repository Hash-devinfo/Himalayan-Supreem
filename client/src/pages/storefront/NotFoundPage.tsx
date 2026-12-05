import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-24 text-center md:px-6">
      <p className="text-sm font-semibold text-sage">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-3 text-muted">The page you are looking for does not exist or has moved.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link to="/" className="btn-primary">Back to home</Link>
        <Link to="/shop" className="btn-secondary">Browse products</Link>
      </div>
    </section>
  );
}
