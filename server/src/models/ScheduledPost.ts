import { Schema, model, type Document } from 'mongoose';

export interface IMediaItem {
  url: string;
  mediaType: 'IMAGE' | 'VIDEO';
}

export interface IScheduledPost extends Document {
  type: 'IMAGE' | 'CAROUSEL' | 'REELS' | 'STORIES';
  mediaItems: IMediaItem[];
  caption?: string;
  scheduledFor: Date;
  status: 'draft' | 'scheduled' | 'processing' | 'published' | 'failed';
  igContainerId?: string;
  igMediaId?: string;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

const mediaItemSchema = new Schema<IMediaItem>(
  {
    url: { type: String, required: true },
    mediaType: { type: String, enum: ['IMAGE', 'VIDEO'], required: true },
  },
  { _id: false }
);

const scheduledPostSchema = new Schema<IScheduledPost>(
  {
    type: { type: String, enum: ['IMAGE', 'CAROUSEL', 'REELS', 'STORIES'], required: true },
    mediaItems: {
      type: [mediaItemSchema],
      required: true,
      validate: {
        validator: (arr: IMediaItem[]) => arr.length > 0 && arr.length <= 10,
        message: 'Between 1 and 10 media items are required.',
      },
    },
    caption: { type: String },
    scheduledFor: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'processing', 'published', 'failed'],
      default: 'scheduled',
      index: true,
    },
    igContainerId: { type: String },
    igMediaId: { type: String },
    error: { type: String },
  },
  { timestamps: true }
);

export const ScheduledPost = model<IScheduledPost>('ScheduledPost', scheduledPostSchema);
