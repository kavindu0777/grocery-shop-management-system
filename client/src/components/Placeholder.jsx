import { useApi } from '../lib/useApi';

// Temporary page: proves this screen's API works. The owner replaces it with the real UI.
export default function Placeholder({ title, owner, load, describe }) {
  const { data, error, loading } = useApi(load);
  return (
    <section>
      <h1>{title}</h1>
      <p className="muted">Owner: {owner}. Replace this file with the real page from the UI document.</p>
      <div className="card">
        <strong>API check: </strong>
        {loading && 'loading...'}
        {error && <span className="error">{error}</span>}
        {data && <span className="ok">{describe(data)}</span>}
      </div>
    </section>
  );
}
