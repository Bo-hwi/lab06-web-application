import { useId, useState } from 'react';
import type { Story } from '../types/post';

export interface StoriesStripProps {
  title: string;
  stories: Story[];
}

export function StoriesStrip({ title, stories }: StoriesStripProps) {
  const headingId = useId();
  const panelId = useId();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = stories.find((story) => story.id === selectedId) ?? null;

  return (
    <section className="stories" aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      <ul className="stories__list">
        {stories.map((story) => (
          <li key={story.id}>
            <button
              type="button"
              className="stories__item"
              aria-expanded={story.id === selectedId}
              aria-controls={panelId}
              onClick={() => setSelectedId((current) => (current === story.id ? null : story.id))}
            >
              <span>{story.label}</span>
              <time dateTime={story.date}>{story.date}</time>
            </button>
          </li>
        ))}
      </ul>
      <div id={panelId} className="stories__panel" aria-live="polite">
        {selected && (
          <p>
            {selected.sample && <strong>SAMPLE · </strong>}
            {selected.summary}{' '}
            {selected.sourceUrl && (
              <a href={selected.sourceUrl} target="_blank" rel="noreferrer">
                Source
              </a>
            )}
          </p>
        )}
      </div>
    </section>
  );
}
