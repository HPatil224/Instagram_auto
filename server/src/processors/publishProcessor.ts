import { ScheduledPost } from '../models/index.js';
import { MetaPublishingService } from '../services/meta/publishing.js';

export interface PublishPostJobPayload {
  scheduledPostId: string;
}

export async function resetScheduledPostForRetry(postId: string) {
  return ScheduledPost.findOneAndUpdate(
    { _id: postId, status: 'failed' },
    { $set: { status: 'scheduled' }, $unset: { error: '' } },
    { new: true }
  ).lean();
}

export async function processPublishPostJob(
  payload: PublishPostJobPayload,
  publisher: Pick<MetaPublishingService, 'publishPost'> = new MetaPublishingService(),
  options?: { retriesRemaining?: boolean }
): Promise<{ published: boolean; skipped?: boolean; mediaId?: string }> {
  const post = await ScheduledPost.findOneAndUpdate(
    { _id: payload.scheduledPostId, status: 'scheduled' },
    { $set: { status: 'processing' }, $unset: { error: '' } },
    { new: true }
  );

  if (!post) {
    return { published: false, skipped: true };
  }

  try {
    const result = await publisher.publishPost({
      type: post.type,
      mediaItems: post.mediaItems,
      caption: post.caption,
      onContainerCreated: async (containerId) => {
        await ScheduledPost.updateOne({ _id: post._id }, { $set: { igContainerId: containerId } });
      },
    });

    await ScheduledPost.updateOne(
      { _id: post._id },
      {
        $set: {
          status: 'published',
          igContainerId: result.containerId,
          igMediaId: result.mediaId,
        },
      }
    );

    console.log(
      `[Publish Success] postId=${String(post._id)} type=${post.type} igMediaId=${result.mediaId}`
    );
    return { published: true, mediaId: result.mediaId };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const willRetry = options?.retriesRemaining === true;
    await ScheduledPost.updateOne(
      { _id: post._id },
      {
        $set: {
          status: willRetry ? 'scheduled' : 'failed',
          error: willRetry ? `${message} (retrying...)` : message,
        },
      }
    );
    console.error(`[Publish Failed] postId=${String(post._id)} error=${message}`);
    throw err;
  }
}
