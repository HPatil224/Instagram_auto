import { Conversation, Message } from '../models/index.js';

export interface DmJobPayload {
  mid: string;
  senderId: string;
  text: string;
  timestamp?: number;
}

export async function processDmJob(payload: DmJobPayload): Promise<{ created: boolean }> {
  const existingMsg = await Message.findOne({ mid: payload.mid }).lean();
  if (existingMsg) {
    return { created: false };
  }

  const now = payload.timestamp ? new Date(payload.timestamp) : new Date();
  const conversation = await Conversation.findOneAndUpdate(
    { igScopedUserId: payload.senderId },
    {
      $set: {
        lastUserMessageAt: now,
        lastMessagePreview: payload.text.slice(0, 120),
      },
      $setOnInsert: {
        igScopedUserId: payload.senderId,
        botPaused: false,
      },
    },
    { upsert: true, new: true }
  );

  try {
    await Message.create({
      conversationId: conversation._id,
      mid: payload.mid,
      direction: 'inbound',
      senderType: 'user',
      text: payload.text,
      status: 'sent',
    });

    console.log(
      `[M1 DM Logged] mid=${payload.mid} senderId=${payload.senderId} text=${JSON.stringify(payload.text)}`
    );
    return { created: true };
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      return { created: false };
    }
    throw err;
  }
}
