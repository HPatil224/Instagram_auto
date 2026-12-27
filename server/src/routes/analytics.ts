import { Router } from 'express';
import {
  CommentEvent,
  Conversation,
  Lead,
  Message,
  ScheduledPost,
} from '../models/index.js';
import { fetchInstagramOverview } from '../services/meta/insights.js';

export interface AnalyticsRouterDeps {
  getIgOverview: typeof fetchInstagramOverview;
}

export function createAnalyticsRouter(
  deps: AnalyticsRouterDeps = { getIgOverview: fetchInstagramOverview }
) {
  const router = Router();

  router.get('/analytics', async (_req, res) => {
    const [
      igOverview,
      commentsTotal,
      commentsMatched,
      commentsSpamHidden,
      conversationsTotal,
      dmsInbound,
      dmsOutboundSent,
      leadsTotal,
      leadsEnrolled,
      postsPublished,
    ] = await Promise.all([
      deps.getIgOverview(),
      CommentEvent.countDocuments(),
      CommentEvent.countDocuments({ matchedRuleId: { $exists: true, $ne: null } }),
      CommentEvent.countDocuments({ spamFlagged: true }),
      Conversation.countDocuments(),
      Message.countDocuments({ direction: 'inbound' }),
      Message.countDocuments({ direction: 'outbound', status: 'sent' }),
      Lead.countDocuments(),
      Lead.countDocuments({ status: 'enrolled' }),
      ScheduledPost.countDocuments({ status: 'published' }),
    ]);

    res.json({
      instagram: igOverview,
      funnel: {
        commentsTotal,
        commentsMatched,
        commentsSpamHidden,
        conversationsTotal,
        dmsInbound,
        dmsOutboundSent,
        leadsTotal,
        leadsEnrolled,
        postsPublished,
      },
    });
  });

  return router;
}
