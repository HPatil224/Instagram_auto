import { Router } from 'express';
import { Types } from 'mongoose';
import { DeliveryLog, Job } from '../models/index.js';
import { resetScheduledPostForRetry } from '../processors/publishProcessor.js';

export function createLogsRouter() {
  const router = Router();

  router.get('/logs', async (req, res) => {
    const actionType = typeof req.query.actionType === 'string' ? req.query.actionType : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';

    const filter: Record<string, unknown> = {};
    if (
      actionType &&
      [
        'PUBLIC_REPLY',
        'PRIVATE_REPLY',
        'SEND_DM',
        'CREATE_CONTAINER',
        'PUBLISH_MEDIA',
        'HIDE_COMMENT',
        'DELETE_COMMENT',
        'SET_MESSENGER_PROFILE',
      ].includes(actionType)
    ) {
      filter.actionType = actionType;
    }
    if (status && ['success', 'failed'].includes(status)) {
      filter.status = status;
    }

    const [logs, totalCount, successCount, failedCount] = await Promise.all([
      DeliveryLog.find(filter).sort({ createdAt: -1 }).limit(100).lean(),
      DeliveryLog.countDocuments(),
      DeliveryLog.countDocuments({ status: 'success' }),
      DeliveryLog.countDocuments({ status: 'failed' }),
    ]);

    res.json({
      logs,
      summary: {
        total: totalCount,
        success: successCount,
        failed: failedCount,
      },
    });
  });

  router.get('/jobs', async (_req, res) => {
    const jobs = await Job.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json({ jobs });
  });

  router.post('/jobs/:id/retry', async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: 'Invalid job id' });
      return;
    }

    const updated = await Job.findOneAndUpdate(
      { _id: req.params.id, status: 'failed' },
      { $set: { status: 'pending', runAt: new Date(), attempts: 0 }, $unset: { lastError: '' } },
      { new: true }
    ).lean();

    if (!updated) {
      res.status(404).json({ error: 'Failed job not found' });
      return;
    }

    if (
      updated.type === 'PUBLISH_POST' &&
      typeof updated.payload?.scheduledPostId === 'string' &&
      Types.ObjectId.isValid(updated.payload.scheduledPostId)
    ) {
      await resetScheduledPostForRetry(updated.payload.scheduledPostId);
    }

    res.json({ job: updated });
  });

  return router;
}
