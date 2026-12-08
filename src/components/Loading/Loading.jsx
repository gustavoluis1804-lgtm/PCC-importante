import './Loading.css';

export default function Loading({ message = 'Carregando dados...' }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <div className="loading-spinner" />
      <span style={{ fontSize: 13 }}>{message}</span>
    </div>
  );
}
