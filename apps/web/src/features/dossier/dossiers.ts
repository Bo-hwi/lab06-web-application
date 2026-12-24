import { z } from 'zod';
import { stories } from '../../data/stories';
import type { Story } from '../../types/post';

const DossierSchema = z.object({
  id: z.string().regex(/^[a-z-]+$/),
  title: z.string().min(1),
  summary: z.string().min(1),
  storyIds: z.array(z.string()),
});

export type Dossier = z.infer<typeof DossierSchema>;

/** Himass and TanVuu are real people: only sourced statements, no claim about guilt or innocence. */
export const dossiers: Dossier[] = z.array(DossierSchema).parse([
  {
    id: 'himass',
    title: 'Himass',
    summary: 'One of the two players named in the ban announcement. This page lists published statements only.',
    storyIds: ['ban-announced', 'teams-respond'],
  },
  {
    id: 'tanvuu',
    title: 'TanVuu',
    summary: 'One of the two players named in the ban announcement. This page lists published statements only.',
    storyIds: ['ban-announced', 'teams-respond'],
  },
  {
    id: 'community',
    title: 'Community',
    summary: 'SAMPLE community content used to demonstrate the page. It is not a real report.',
    storyIds: ['sample-community-thread'],
  },
]);

export const findDossier = (id: string | undefined): Dossier | undefined => dossiers.find((dossier) => dossier.id === id);

export const storiesOf = (dossier: Dossier): Story[] => stories.filter((story) => dossier.storyIds.includes(story.id));
