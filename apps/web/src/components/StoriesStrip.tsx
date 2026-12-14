import { useId, useState } from 'react';
import type { Story, StoryProps } from '../types/post';

function StoryChip({ story, expanded, controlsId, onToggle }: StoryProps) {
  return (
    <button
      type="button"
      className="stories__item"
      aria-expanded={expanded}
      aria-controls={controlsId}
      onClick={() => onToggle(story.id)}
    >
      <span>
        {story.sample && 'SAMPLE - '}
        {story.label}
      </span>
      <time dateTime={story.date}>{story.date}</time>
    </button>
  );
}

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
            <StoryChip
              story={story}
              expanded={story.id === selectedId}
              controlsId={panelId}
              onToggle={(id) => setSelectedId((current) => (current === id ? null : id))}
            />
          </li>
        ))}
      </ul>
      <div id={panelId} className="stories__panel" aria-live="polite">
        {selected && (
          <p>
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