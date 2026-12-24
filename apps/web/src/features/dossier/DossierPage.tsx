import { useEffect, useId, useRef, useState } from 'react';
import { NavLink, useParams } from 'react-router';
import { AuthControls } from '../../components/AuthControls';
import { PetitionPanel } from '../tally/PetitionPanel';
import { dossiers, findDossier, storiesOf } from './dossiers';

export function DossierPage() {
  const { id } = useParams();
  const dossier = findDossier(id);
  const drawerId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <main className="app-main dossier">
      {/* The container query decides between a sliding drawer and a permanent column. */}
      <div className="dossier__layout">
        <button
          ref={toggleRef}
          type="button"
          className="dossier__toggle"
          aria-expanded={open}
          aria-controls={drawerId}
          onClick={() => setOpen((current) => !current)}
        >
          {open ? 'Close dossier list' : 'All dossiers'}
        </button>
        <nav id={drawerId} aria-label="Dossiers" className="dossier__drawer" data-open={open}>
          <ul>
            {dossiers.map((entry) => (
              <li key={entry.id}>
                <NavLink to={`/dossier/${entry.id}`} onClick={() => setOpen(false)}>
                  {entry.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="dossier__content">
          {dossier ? (
            <>
              <h1>Dossier: {dossier.title}</h1>
              <p>{dossier.summary}</p>
              <h2>Published statements</h2>
              <ol className="dossier__events">
                {storiesOf(dossier).map((story) => (
                  <li key={story.id}>
                    <h3>{story.label}</h3>
                    <time dateTime={story.date}>{story.date}</time>
                    <p>{story.summary}</p>
                    {story.sourceUrl && (
                      <a href={story.sourceUrl} target="_blank" rel="noreferrer">
                        Source: {story.label}
                      </a>
                    )}
                  </li>
                ))}
              </ol>
              <PetitionPanel />
              <div className="app-header__auth">
                <AuthControls />
              </div>
            </>
          ) : (
            <>
              <h1>Dossier not found</h1>
              <p>Choose a dossier from the list.</p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
