import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema(
  {
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      default: null,
      index: true,
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      default: null,
      index: true,
    },
    filename: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
    },
    kind: {
      type: String,
      enum: ['image', 'file'],
      required: true,
    },
    data: {
      type: Buffer,
      required: true,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

attachmentSchema.pre('validate', function ensureTarget(next) {
  const hasConversation = Boolean(this.conversation);
  const hasRoom = Boolean(this.room);
  if (hasConversation === hasRoom) {
    return next(
      new Error('Attachment must belong to either a conversation or a room, not both or neither.')
    );
  }
  return next();
});

const Attachment = mongoose.model('Attachment', attachmentSchema);
export default Attachment;
