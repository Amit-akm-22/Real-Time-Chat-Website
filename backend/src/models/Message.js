import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      default: null,
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      default: null,
    },
    content: {
      type: String,
      default: '',
      trim: true,
      maxlength: [4000, 'Message cannot exceed 4000 characters'],
    },
    messageType: {
      type: String,
      enum: ['text', 'image', 'file', 'system'],
      default: 'text',
    },
    attachments: {
      type: [
        {
          fileId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Attachment',
            required: true,
          },
          filename: {
            type: String,
            required: true,
            trim: true,
          },
          mimeType: {
            type: String,
            required: true,
            trim: true,
          },
          size: {
            type: Number,
            required: true,
          },
          kind: {
            type: String,
            enum: ['image', 'file'],
            required: true,
          },
        },
      ],
      default: [],
    },
    clientMessageId: {
      type: String,
      default: null,
      trim: true,
    },
    deliveredTo: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  {
    timestamps: true,
  }
);

messageSchema.pre('validate', function ensureTargetAndBody(next) {
  const hasConversation = Boolean(this.conversation);
  const hasRoom = Boolean(this.room);
  if (hasConversation === hasRoom) {
    return next(new Error('Message must belong to either a conversation or a room, not both or neither.'));
  }
  const hasText = Boolean(this.content && this.content.trim().length > 0);
  const hasAttachments = Array.isArray(this.attachments) && this.attachments.length > 0;
  if (!hasText && !hasAttachments) {
    return next(new Error('Message must include text or at least one attachment.'));
  }
  return next();
});

messageSchema.index({ conversation: 1, _id: -1 });
messageSchema.index({ room: 1, _id: -1 });
messageSchema.index(
  { sender: 1, clientMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientMessageId: { $type: 'string' } },
  }
);

const Message = mongoose.model('Message', messageSchema);
export default Message;
