import { Schema, model, type Document } from 'mongoose';

export type DeliveryActionType =
  | 'PUBLIC_REPLY'
  | 'PRIVATE_REPLY'
  | 'SEND_DM'
  | 'CREATE_CONTAINER'
  | 'PUBLISH_MEDIA'
  | 'HIDE_COMMENT'
  | 'DELETE_COMMENT'
  | 'SET_MESSENGER_PROFILE';

export interface IDeliveryLog extends Document {
  actionType: DeliveryActionType;
  targetId: string;
  status: 'success' | 'failed';
  httpStatus?: number;
  metaResponse?: Record<string, unknown>;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const deliveryLogSchema = new Schema<IDeliveryLog>(
  {
    actionType: {
      type: String,
      enum: [
        'PUBLIC_REPLY',
        'PRIVATE_REPLY',
        'SEND_DM',
        'CREATE_CONTAINER',
        'PUBLISH_MEDIA',
        'HIDE_COMMENT',
        'DELETE_COMMENT',
        'SET_MESSENGER_PROFILE',
      ],
      required: true,
      index: true,
    },
    targetId: { type: String, required: true, index: true },
    status: { type: String, enum: ['success', 'failed'], required: true, index: true },
    httpStatus: { type: Number },
    metaResponse: { type: Schema.Types.Mixed },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

export const DeliveryLog = model<IDeliveryLog>('DeliveryLog', deliveryLogSchema);
