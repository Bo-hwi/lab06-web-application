export function ErrorFallback() {
  return (
    <main className="app-main" role="alert">
      <h1>Something went wrong</h1>
      <p>The error has been reported. Reload the page to try again.</p>
      <button type="button" onClick={() => window.location.reload()}>
        Reload
      </button>
    </main>
  );
}
