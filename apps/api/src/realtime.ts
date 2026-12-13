import Pusher from 'pusher';
import type { PostDto } from './models/Post.js';

export const POSTS_CHANNEL = 'posts';
export const POST_CREATED_EVENT = 'post-created';

/** Broadcasts a newly saved post. Injected so tests never contact Pusher. */
export type PublishPost = (post: PostDto) => Promise<void>;

export const noopPublisher: PublishPost = async () => {};

export interface PusherConfig {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
}

export function createPusherPublisher(config: PusherConfig): PublishPost {
  const pusher = new Pusher({
    appId: config.appId,
    key: config.key,
    secret: config.secret,
    cluster: config.cluster,
    useTLS: true,
  });

  return async (post) => {
    await pusher.trigger(POSTS_CHANNEL, POST_CREATED_EVENT, post);
  };
}
