// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — SCHEDULER MODULE
//   Zentic Studio
//   Manages post queue and timed publishing
// ═══════════════════════════════════════════

const cron       = require('node-cron');
const groqClient = require('./groqClient');
const analytics  = require('./analytics');
const fs         = require('fs').promises;
const path       = require('path');

// ── QUEUE FILE ──
const QUEUE_FILE = path.join(__dirname, 'post_queue.json');

// ── BEST POSTING TIMES (24hr format) ──
const BEST_TIMES = {
  linkedin: [
    { hour: 7,  minute: 30 }, // 7:30 AM
    { hour: 12, minute: 0  }, // 12:00 PM
    { hour: 17, minute: 30 }, // 5:30 PM
  ],
  twitter: [
    { hour: 8,  minute: 0  }, // 8:00 AM
    { hour: 12, minute: 30 }, // 12:30 PM
    { hour: 19, minute: 0  }, // 7:00 PM
  ],
  facebook: [
    { hour: 9,  minute: 0  }, // 9:00 AM
    { hour: 13, minute: 0  }, // 1:00 PM
    { hour: 20, minute: 0  }, // 8:00 PM
  ]
};

// ── AUTO MODE TOPICS (rotates daily) ──
const AUTO_TOPICS = [
  { topic: 'A key lesson I learned this week',          type: 'journey_update'  },
  { topic: 'A practical tip from my work experience',   type: 'skill_sharing'   },
  { topic: 'An exciting trend I am seeing in my field', type: 'industry_trend'  },
  { topic: 'A challenge I overcame and what I learned', type: 'storytelling'    },
  { topic: 'Something valuable every professional should know', type: 'educational' },
  { topic: 'A tool or technique that changed my workflow', type: 'skill_sharing' },
  { topic: 'My thoughts on the future of my industry',  type: 'industry_trend'  }
];

// ═══════════════════════════════════════════
//   INITIALIZE QUEUE FILE
// ═══════════════════════════════════════════
async function initQueueFile() {
  try {
    await fs.access(QUEUE_FILE);
  } catch {
    const initial = {
      queue:      [],
      processed:  [],
      createdAt:  new Date().toISOString()
    };
    await fs.writeFile(QUEUE_FILE, JSON.stringify(initial, null, 2));
    console.log('Post queue file initialized');
  }
}

// ═══════════════════════════════════════════
//   ADD POST TO QUEUE
// ═══════════════════════════════════════════
async function addToQueue(postData) {
  await initQueueFile();

  const raw  = await fs.readFile(QUEUE_FILE, 'utf8');
  const db   = JSON.parse(raw);

  const queueItem = {
    id:            Date.now().toString(),
    content:       postData.content,
    platform:      postData.platform,
    scheduledTime: postData.scheduledTime,
    status:        'pending',
    retries:       0,
    createdAt:     new Date().toISOString()
  };

  db.queue.push(queueItem);
  await fs.writeFile(QUEUE_FILE, JSON.stringify(db, null, 2));

  console.log(`Added to queue: ${postData.platform} post at ${postData.scheduledTime}`);
  return queueItem;
}

// ═══════════════════════════════════════════
//   GET PENDING QUEUE
// ═══════════════════════════════════════════
async function getPendingQueue() {
  await initQueueFile();
  const raw = await fs.readFile(QUEUE_FILE, 'utf8');
  const db  = JSON.parse(raw);
  return db.queue.filter(item => item.status === 'pending');
}

// ═══════════════════════════════════════════
//   GET FULL QUEUE STATS
// ═══════════════════════════════════════════
async function getQueueStats() {
  await initQueueFile();
  const raw = await fs.readFile(QUEUE_FILE, 'utf8');
  const db  = JSON.parse(raw);

  return {
    pending:   db.queue.filter(i => i.status === 'pending').length,
    sent:      db.queue.filter(i => i.status === 'sent').length,
    failed:    db.queue.filter(i => i.status === 'failed').length,
    total:     db.queue.length,
    processed: db.processed.length
  };
}

// ═══════════════════════════════════════════
//   PROCESS DUE POSTS
//   Checks queue every minute for due posts
// ═══════════════════════════════════════════
async function processDuePosts() {
  try {
    const pending = await getPendingQueue();
    const now     = new Date();

    const duePosts = pending.filter(post => {
      const scheduledTime = new Date(post.scheduledTime);
      return scheduledTime <= now;
    });

    if (duePosts.length === 0) return;

    console.log(`Processing ${duePosts.length} due post(s)...`);

    for (const post of duePosts) {
      await processPost(post);
    }

  } catch (error) {
    console.error('Error processing due posts:', error.message);
  }
}

// ═══════════════════════════════════════════
//   PROCESS SINGLE POST
// ═══════════════════════════════════════════
async function processPost(post) {
  try {
    console.log(`Processing post ${post.id} for ${post.platform}...`);

    // Log the post attempt
    await analytics.logPost({
      platform:       post.platform,
      contentPreview: post.content.substring(0, 100),
      status:         'processing',
      timestamp:      new Date().toISOString()
    });

    // Update status to sent
    await updatePostStatus(post.id, 'sent');

    console.log(`✅ Post ${post.id} processed for ${post.platform}`);
    return true;

  } catch (error) {
    console.error(`Failed to process post ${post.id}:`, error.message);

    // Retry logic — max 3 retries
    if (post.retries < 3) {
      await updatePostStatus(post.id, 'pending', post.retries + 1);
      console.log(`Retry ${post.retries + 1}/3 scheduled for post ${post.id}`);
    } else {
      await updatePostStatus(post.id, 'failed');
      console.log(`Post ${post.id} failed after 3 retries`);
    }

    return false;
  }
}

// ═══════════════════════════════════════════
//   UPDATE POST STATUS IN QUEUE
// ═══════════════════════════════════════════
async function updatePostStatus(postId, status, retries = null) {
  const raw = await fs.readFile(QUEUE_FILE, 'utf8');
  const db  = JSON.parse(raw);

  db.queue = db.queue.map(post => {
    if (post.id === postId) {
      const updated = { ...post, status, updatedAt: new Date().toISOString() };
      if (retries !== null) updated.retries = retries;
      if (status === 'sent') updated.sentAt = new Date().toISOString();
      return updated;
    }
    return post;
  });

  await fs.writeFile(QUEUE_FILE, JSON.stringify(db, null, 2));
}

// ═══════════════════════════════════════════
//   AUTO MODE — GENERATE & QUEUE DAILY POSTS
// ═══════════════════════════════════════════
async function generateDailyPosts(settings) {
  console.log('Auto Mode: Generating daily posts...');

  const {
    groqApiKey,
    userName,
    userNiche,
    linkedinUrl,
    twitterHandle,
    facebookUrl
  } = settings;

  if (!groqApiKey) {
    console.log('Auto Mode: No API key configured');
    return { success: false, error: 'No API key' };
  }

  // Determine platforms
  const platforms = [];
  if (linkedinUrl)    platforms.push('linkedin');
  if (twitterHandle)  platforms.push('twitter');
  if (facebookUrl)    platforms.push('facebook');

  if (platforms.length === 0) {
    console.log('Auto Mode: No platforms configured');
    return { success: false, error: 'No platforms configured' };
  }

  // Pick today's topic
  const dayIndex   = new Date().getDay();
  const topicEntry = AUTO_TOPICS[dayIndex % AUTO_TOPICS.length];

  console.log(`Auto Mode Topic: "${topicEntry.topic}"`);

  const results = [];

  for (const platform of platforms) {
    try {
      // Generate post
      const post = await groqClient.generatePost({
        topic:       topicEntry.topic,
        platform,
        contentType: topicEntry.type,
        userName:    userName  || 'Professional',
        userNiche:   userNiche || 'Technology',
        apiKey:      groqApiKey
      });

      // Get best posting time for this platform
      const bestTime  = getBestPostingTime(platform);

      // Add to queue
      const queueItem = await addToQueue({
        content:       post,
        platform,
        scheduledTime: bestTime.toISOString()
      });

      results.push({
        platform,
        success:       true,
        scheduledTime: bestTime.toISOString(),
        preview:       post.substring(0, 80)
      });

      console.log(`✅ Auto-generated ${platform} post, scheduled for ${bestTime.toLocaleTimeString()}`);

    } catch (error) {
      console.error(`Auto Mode failed for ${platform}:`, error.message);
      results.push({ platform, success: false, error: error.message });
    }
  }

  return { success: true, results };
}

// ═══════════════════════════════════════════
//   GET BEST POSTING TIME
//   Returns next optimal posting time for platform
// ═══════════════════════════════════════════
function getBestPostingTime(platform) {
  const times = BEST_TIMES[platform] || BEST_TIMES.linkedin;
  const now   = new Date();

  // Find next upcoming best time today
  for (const time of times) {
    const candidate = new Date();
    candidate.setHours(time.hour, time.minute, 0, 0);

    if (candidate > now) {
      return candidate;
    }
  }

  // All times passed today → use first time tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(times[0].hour, times[0].minute, 0, 0);
  return tomorrow;
}

// ═══════════════════════════════════════════
//   START ALL CRON JOBS
// ═══════════════════════════════════════════
function startScheduler() {
  console.log('Starting AutoSocial AI Scheduler...');

  // ── JOB 1: Check due posts every minute ──
  cron.schedule('* * * * *', async () => {
    await processDuePosts();
  });

  // ── JOB 2: Clean old processed posts daily at midnight ──
  cron.schedule('0 0 * * *', async () => {
    await cleanOldPosts();
    console.log('Daily cleanup completed');
  });

  // ── JOB 3: Log daily summary at 11 PM ──
  cron.schedule('0 23 * * *', async () => {
    const stats = await getQueueStats();
    console.log('Daily Summary:', stats);
  });

  console.log('✅ Scheduler started — checking queue every minute');
}

// ═══════════════════════════════════════════
//   CLEAN OLD POSTS (keep last 30 days)
// ═══════════════════════════════════════════
async function cleanOldPosts() {
  try {
    const raw      = await fs.readFile(QUEUE_FILE, 'utf8');
    const db       = JSON.parse(raw);
    const cutoff   = new Date();
    cutoff.setDate(cutoff.getDate() - 30);

    // Move old sent/failed to processed archive
    const toArchive = db.queue.filter(p => {
      if (p.status === 'pending') return false;
      return new Date(p.createdAt) < cutoff;
    });

    db.processed = [...(db.processed || []), ...toArchive].slice(-200);
    db.queue     = db.queue.filter(p => {
      if (p.status === 'pending') return true;
      return new Date(p.createdAt) >= cutoff;
    });

    await fs.writeFile(QUEUE_FILE, JSON.stringify(db, null, 2));
    console.log(`Cleaned ${toArchive.length} old posts`);

  } catch (error) {
    console.error('Cleanup error:', error.message);
  }
}

module.exports = {
  startScheduler,
  addToQueue,
  getPendingQueue,
  getQueueStats,
  generateDailyPosts,
  getBestPostingTime,
  processDuePosts
};