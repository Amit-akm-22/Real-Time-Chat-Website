import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    participants: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
      ],
      validate: {
        validator(arr) {
          return Array.isArray(arr) && arr.length === 2;
        },
        message: 'A direct conversation must have exactly 2 participants.',
      },
    },
    participantPairKey: {
      type: String,
      required: true,
      unique: true,
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    unreadCounts: {
      type: Map,
      of: Number,
      default: () => new Map(),
    },
    favourites: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    acceptedBy: [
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

conversationSchema.index({ participants: 1, lastMessageAt: -1 });

conversationSchema.statics.buildParticipantPairKey = function buildParticipantPairKey(userA, userB) {
  return [String(userA), String(userB)].sort().join(':');
};

const Conversation = mongoose.model('Conversation', conversationSchema);
export default Conversation;
