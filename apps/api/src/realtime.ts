import Pusher from 'pusher';
import type { PostDto } from './models/Post.js';
import type { TallyDto } from './models/Tally.js';

export const POSTS_CHANNEL = 'posts';
export const POST_CREATED_EVENT = 'post-created';
export const TALLIES_CHANNEL = 'tallies';
export const TALLY_UPDATED_EVENT = 'tally-updated';

/** Broadcasts a newly saved post. Injected so tests never contact Pusher. */
export type PublishPost = (post: PostDto) => Promise<void>;

export const noopPublisher: PublishPost = async () => {};

/** Broadcasts a changed counter. */
export type PublishTally = (tally: TallyDto) => Promise<void>;

export interface PusherConfig {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
}

export function createPusherPublishers(config: PusherConfig): { publishPost: PublishPost; publishTally: PublishTally } {
  const pusher = new Pusher({
    appId: config.appId,
    key: config.key,
    secret: config.secret,
    cluster: config.cluster,
    useTLS: true,
  });

  return {
    publishPost: async (post) => {
      await pusher.trigger(POSTS_CHANNEL, POST_CREATED_EVENT, post);
    },
    publishTally: async (tally) => {
      await pusher.trigger(TALLIES_CHANNEL, TALLY_UPDATED_EVENT, tally);
    },
  };
}
