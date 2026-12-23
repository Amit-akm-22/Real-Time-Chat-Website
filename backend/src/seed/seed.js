import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Room from '../models/Room.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { generateUniqueRoomCode } from '../services/room.service.js';

const DEMO_USERS = [
  {
    name: 'Alex Morgan',
    username: 'alexmorgan',
    email: 'alex.demo@pulsechat.dev',
    password: 'DemoUser@123',
    bio: 'Product Engineer & Real-time Systems Architect',
    lastSeenMinutesAgo: 6,
  },
  {
    name: 'Maya Lin',
    username: 'mayalin',
    email: 'maya.demo@pulsechat.dev',
    password: 'DemoUser@123',
    bio: 'UI/UX Designer focused on clean messaging workflows',
    lastSeenMinutesAgo: 14,
  },
  {
    name: 'Daniel Carter',
    username: 'danielcarter',
    email: 'daniel.demo@pulsechat.dev',
    password: 'DemoUser@123',
    bio: 'Backend & Distributed WebSockets Developer',
    lastSeenMinutesAgo: 35,
  },
  {
    name: 'Sofia Patel',
    username: 'sofiapatel',
    email: 'sofia.demo@pulsechat.dev',
    password: 'DemoUser@123',
    bio: 'Frontend Engineer building accessible web apps',
    lastSeenMinutesAgo: 52,
  },
  {
    name: 'Rohan Verma',
    username: 'rohanverma',
    email: 'rohan.demo@pulsechat.dev',
    password: 'DemoUser@123',
    bio: 'Full-Stack Developer & Cloud Infrastructure Enthusiast',
    lastSeenMinutesAgo: 95,
  },
  {
    name: 'Elena Rostova',
    username: 'elenarostova',
    email: 'elena.demo@pulsechat.dev',
    password: 'DemoUser@123',
    bio: 'QA Automation Lead & Performance Testing Specialist',
    lastSeenMinutesAgo: 140,
  },
  {
    name: "Liam O'Connor",
    username: 'liamoconnor',
    email: 'liam.demo@pulsechat.dev',
    password: 'DemoUser@123',
    bio: 'Product Designer crafting crisp micro-interactions',
    lastSeenMinutesAgo: 210,
  },
  {
    name: 'Priya Nair',
    username: 'priyanair',
    email: 'priya.demo@pulsechat.dev',
    password: 'DemoUser@123',
    bio: 'DevOps Engineer automating CI/CD & container deployments',
    lastSeenMinutesAgo: 360,
  },
  {
    name: 'Marcus Brooks',
    username: 'marcusbrooks',
    email: 'marcus.demo@pulsechat.dev',
    password: 'DemoUser@123',
    bio: 'Security Engineer focused on auth flows & API hardening',
    lastSeenMinutesAgo: 720,
  },
  {
    name: 'Chloe Kim',
    username: 'chloekim',
    email: 'chloe.demo@pulsechat.dev',
    password: 'DemoUser@123',
    bio: 'Community Manager & Technical Writer',
    lastSeenMinutesAgo: 1440,
  },
];

const runSeed = async () => {
  await connectDB();
  console.log('Connected to MongoDB for seeding...');

  const users = [];
  for (const demo of DEMO_USERS) {
    const { lastSeenMinutesAgo, ...userFields } = demo;
    let user = await User.findOne({
      $or: [{ email: userFields.email }, { username: userFields.username }],
    });
    if (!user) {
      user = await User.create({
        ...userFields,
        lastSeen: new Date(Date.now() - lastSeenMinutesAgo * 60 * 1000),
      });
      console.log(`Created demo user: ${userFields.email} (${userFields.username})`);
    } else {
      console.log(`Demo user already exists: ${userFields.email}`);
    }
    users.push(user);
  }

  const [alex, maya, daniel, sofia, rohan, elena, liam, priya, marcus, chloe] = users;

  // Create sample public rooms if missing
  const roomSpecs = [
    {
      name: 'General Lounge',
      description: 'Open workspace for community introductions, updates, and discussions.',
      isPrivate: false,
      members: [alex._id, maya._id, daniel._id, sofia._id, rohan._id, elena._id, liam._id, priya._id, marcus._id, chloe._id],
      createdBy: alex._id,
    },
    {
      name: 'Frontend Architecture',
      description: 'React, state management, responsive CSS, and UI craft.',
      isPrivate: false,
      members: [alex._id, maya._id, sofia._id, liam._id, chloe._id],
      createdBy: maya._id,
    },
    {
      name: 'Backend & Security',
      description: 'Express APIs, JWT refresh rotation, and Socket.IO scaling.',
      isPrivate: false,
      members: [alex._id, daniel._id, rohan._id, priya._id, marcus._id],
      createdBy: daniel._id,
    },
    {
      name: 'Design & Product',
      description: 'UX feedback, wireframes, accessibility reviews, and feature ideas.',
      isPrivate: false,
      members: [maya._id, liam._id, sofia._id, elena._id, chloe._id],
      createdBy: liam._id,
    },
  ];

  for (const spec of roomSpecs) {
    const existing = await Room.findOne({ name: spec.name });
    if (!existing) {
      const roomCode = await generateUniqueRoomCode();
      const room = await Room.create({
        ...spec,
        roomCode,
        admins: [spec.createdBy],
      });
      const welcomeMsg = await Message.create({
        sender: spec.createdBy,
        room: room._id,
        content: `Welcome to ${spec.name}! Feel free to share updates here.`,
        deliveredTo: [spec.createdBy],
        readBy: [spec.createdBy],
      });
      room.lastMessage = welcomeMsg._id;
      room.lastMessageAt = welcomeMsg.createdAt;
      await room.save();
      console.log(`Created demo room: ${room.name} (${room.roomCode})`);
    }
  }

  // Create sample direct conversation between Alex and Maya
  const pairKey = Conversation.buildParticipantPairKey(alex._id, maya._id);
  let conv = await Conversation.findOne({ participantPairKey: pairKey });
  if (!conv) {
    conv = await Conversation.create({
      participants: [alex._id, maya._id],
      participantPairKey: pairKey,
      acceptedBy: [alex._id, maya._id],
    });
    const m1 = await Message.create({
      sender: maya._id,
      conversation: conv._id,
      content: 'Hey Alex! Ready to review the new PulseChat dashboard layout?',
      deliveredTo: [maya._id, alex._id],
      readBy: [maya._id],
    });
    const m2 = await Message.create({
      sender: alex._id,
      conversation: conv._id,
      content: 'Yes! Looks super clean — Socket.IO real-time sync is wired up too.',
      deliveredTo: [alex._id, maya._id],
      readBy: [alex._id],
    });
    conv.lastMessage = m2._id;
    conv.lastMessageAt = m2.createdAt;
    await conv.save();
    console.log('Created sample direct conversation between Alex and Maya');
  }

  console.log('\nDemo Accounts (Development Only):');
  for (const demo of DEMO_USERS) {
    console.log(`  - ${demo.email} / ${demo.password}`);
  }

  await disconnectDB();
  process.exit(0);
};

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
