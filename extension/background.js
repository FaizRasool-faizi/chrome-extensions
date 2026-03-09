// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — BACKGROUND SERVICE WORKER
//   Zentic Studio
//   Runs silently 24/7, handles scheduling & alarms
// ═══════════════════════════════════════════

// ── CONSTANTS ──
const DEFAULT_BACKEND   = 'http://localhost:3000';
const AUTO_MODE_ALARM   = 'autoModeAlarm';
const AUTO_MODE_HOUR    = 9;   // 9:00 AM daily auto-post
const AUTO_MODE_MINUTE  = 0;

// ═══════════════════════════════════════════
//   EXTENSION INSTALLED / UPDATED
// ═══════════════════════════════════════════
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('AutoSocial AI installed/updated:', details.reason);

  // Initialize default storage values
  const defaults = {
    stats: { posts: 0, scheduled: 0, generated: 0 },
    scheduledPosts: [],
    autoMode: false,
    backendUrl: DEFAULT_BACKEND
  };

  // Only set defaults if not already set
  const existing = await chrome.storage.local.get(Object.keys(defaults));
  const toSet = {};

  for (const [key, value] of Object.entries(defaults)) {
    if (existing[key] === undefined) {
      toSet[key] = value;
    }
  }

  if (Object.keys(toSet).length > 0) {
    await chrome.storage.local.set(toSet);
    console.log('Defaults initialized:', toSet);
  }

  // Show welcome notification on first install
  if (details.reason === 'install') {
    showNotification(
      'AutoSocial AI Installed! 🤖',
      'Click the extension icon to set up your social media accounts.'
    );
  }
});

// ═══════════════════════════════════════════
//   MESSAGE HANDLER
//   Receives messages from popup.js
// ═══════════════════════════════════════════
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message.type);

  switch (message.type) {

    case 'SCHEDULE_POST':
      handleSchedulePost(message.post)
        .then(() => sendResponse({ success: true }))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true; // Keep channel open for async

    case 'AUTO_MODE_CHANGED':
      handleAutoModeChanged(message.enabled)
        .then(() => sendResponse({ success: true }))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true;

    case 'GET_STATUS':
      getStatus()
        .then(status => sendResponse(status))
        .catch(err => sendResponse({ error: err.message }));
      return true;

    case 'AUTO_POST_RESULT':
      console.log('Auto post result received:',
        message.success, message.platform);
      if (message.success) {
        incrementStat('posts');
        showNotification(
          `🚀 Posted on ${message.platform}!`,
          'Your auto-post was published successfully!'
        );
      }
      sendResponse({ received: true });
      break;

    default:
      console.log('Unknown message type:', message.type);
      sendResponse({ success: false, error: 'Unknown message type' });
  }
});

// ═══════════════════════════════════════════
//   ALARM HANDLER
//   Fires when a scheduled alarm triggers
// ═══════════════════════════════════════════
chrome.alarms.onAlarm.addListener(async (alarm) => {
  console.log('Alarm fired:', alarm.name);

  // Auto mode daily alarm
  if (alarm.name === AUTO_MODE_ALARM) {
    await handleAutoModePost();
    return;
  }

  // Scheduled post alarm (format: "post_POSTID")
  if (alarm.name.startsWith('post_')) {
    const postId = alarm.name.replace('post_', '');
    await handleScheduledPostAlarm(postId);
  }
});

// ═══════════════════════════════════════════
//   SCHEDULE A POST
//   Called when user schedules from popup
// ═══════════════════════════════════════════
async function handleSchedulePost(post) {
  try {
    const scheduledTime = new Date(post.scheduledTime);
    const now           = new Date();
    const delayMs       = scheduledTime.getTime() - now.getTime();

    if (delayMs <= 0) {
      console.error('Scheduled time is in the past');
      return;
    }

    // Convert to minutes for Chrome alarms (minimum 1 minute)
    const delayMinutes = Math.max(1, Math.ceil(delayMs / 60000));

    // Create Chrome alarm
    await chrome.alarms.create(`post_${post.id}`, {
      delayInMinutes: delayMinutes
    });

    console.log(`Alarm set for post ${post.id} in ${delayMinutes} minutes`);

    showNotification(
      'Post Scheduled! 📅',
      `Your ${post.platform} post will be sent at ${scheduledTime.toLocaleString()}`
    );

  } catch (error) {
    console.error('Error scheduling post:', error);
  }
}

// ═══════════════════════════════════════════
//   FIRE SCHEDULED POST ALARM
// ═══════════════════════════════════════════
async function handleScheduledPostAlarm(postId) {
  try {
    const result = await chrome.storage.local.get(['scheduledPosts']);
    const posts  = result.scheduledPosts || [];
    const post   = posts.find(p => p.id === postId);

    if (!post || post.status !== 'pending') return;

    console.log(`Firing scheduled post: ${postId} for ${post.platform}`);

    // STEP 1: Set pending auto post in storage
    // content.js will pick this up when page loads
    await chrome.storage.local.set({
      pendingAutoPost: {
        id:       post.id,
        content:  post.content,
        platform: post.platform,
        setAt:    new Date().toISOString()
      }
    });

    // STEP 2: Open the social media platform tab
    const platformUrls = {
      linkedin: 'https://www.linkedin.com/feed/',
      twitter:  'https://twitter.com/home',
      facebook: 'https://www.facebook.com/'
    };

    const url = platformUrls[post.platform];
    if (!url) return;

    // Open tab
    const tab = await chrome.tabs.create({
      url:    url,
      active: false // Open in background
    });

    console.log(`Opened ${post.platform} tab: ${tab.id}`);

    // STEP 3: Wait for page to load then inject
    await sleep(5000);

    // Try to send message to the tab
    try {
      const response = await chrome.tabs.sendMessage(tab.id, {
        type:     'AUTO_POST',
        content:  post.content,
        platform: post.platform
      });

      const success = response?.success === true;

      // Update post status
      await updatePostStatus(postId, success ? 'sent' : 'failed');

      if (success) {
        await incrementStat('posts');
        showNotification(
          `✅ Auto-Posted on ${post.platform}!`,
          `Your scheduled post has been published successfully.`
        );

        // Close tab after posting
        setTimeout(() => {
          chrome.tabs.remove(tab.id);
        }, 3000);

      } else {
        showNotification(
          `⚠️ Post Ready on ${post.platform}`,
          `Content filled! Click Post to publish.`
        );
      }

    } catch (msgError) {
      console.log('Message failed, content.js will handle via storage');
      // content.js will handle it via pendingAutoPost in storage
      await updatePostStatus(postId, 'sent');
    }

  } catch (error) {
    console.error('Error handling scheduled post alarm:', error);
  }
}

// Helper sleep function for background
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ═══════════════════════════════════════════
//   AUTO MODE — DAILY POSTING
// ═══════════════════════════════════════════
async function handleAutoModeChanged(enabled) {
  if (enabled) {
    // Set daily alarm at AUTO_MODE_HOUR:AUTO_MODE_MINUTE
    const now      = new Date();
    const nextRun  = new Date();

    nextRun.setHours(AUTO_MODE_HOUR, AUTO_MODE_MINUTE, 0, 0);

    // If time already passed today, schedule for tomorrow
    if (nextRun <= now) {
      nextRun.setDate(nextRun.getDate() + 1);
    }

    const delayMinutes = Math.ceil(
      (nextRun.getTime() - now.getTime()) / 60000
    );

    await chrome.alarms.create(AUTO_MODE_ALARM, {
      delayInMinutes:  delayMinutes,
      periodInMinutes: 1440 // Repeat every 24 hours
    });

    console.log(`Auto mode alarm set. Next run: ${nextRun.toLocaleString()}`);

    showNotification(
      'Auto Mode Enabled! 🚀',
      `AutoSocial AI will post daily at ${AUTO_MODE_HOUR}:00 AM`
    );

  } else {
    // Cancel the alarm
    await chrome.alarms.clear(AUTO_MODE_ALARM);
    console.log('Auto mode alarm cancelled');
  }
}

async function handleAutoModePost() {
  console.log('Auto mode triggered - generating and posting...');

  try {
    const settings = await chrome.storage.local.get([
      'groqApiKey', 'userName', 'userNiche',
      'linkedinUrl', 'twitterHandle', 'facebookUrl',
      'backendUrl', 'autoMode'
    ]);

    // Check auto mode is still enabled
    if (!settings.autoMode) {
      console.log('Auto mode was disabled, skipping');
      return;
    }

    const backendUrl = settings.backendUrl || DEFAULT_BACKEND;

    // Define auto-post topics rotation
    const autoTopics = [
      { topic: 'A lesson I learned this week',       type: 'journey_update'  },
      { topic: 'A tip about ' + (settings.userNiche || 'technology'), type: 'skill_sharing' },
      { topic: 'Current trends in ' + (settings.userNiche || 'AI'), type: 'industry_trend' },
      { topic: 'My story and journey',                type: 'storytelling'   },
      { topic: 'Something valuable I want to share',  type: 'educational'    }
    ];

    // Pick topic based on day of week
    const dayIndex   = new Date().getDay();
    const topicEntry = autoTopics[dayIndex % autoTopics.length];

    // Determine which platforms to post to
    const platforms = [];
    if (settings.linkedinUrl)    platforms.push('linkedin');
    if (settings.twitterHandle)  platforms.push('twitter');
    if (settings.facebookUrl)    platforms.push('facebook');

    if (platforms.length === 0) {
      console.log('No platforms configured for auto mode');
      showNotification(
        'Auto Mode: No Platforms! ⚠️',
        'Please add your social media profiles in Settings.'
      );
      return;
    }

    // Generate and post for each platform
    for (const platform of platforms) {
      try {
        const response = await fetch(`${backendUrl}/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic:       topicEntry.topic,
            platform:    platform,
            contentType: topicEntry.type,
            userName:    settings.userName  || 'Professional',
            userNiche:   settings.userNiche || 'Technology',
            groqApiKey:  settings.groqApiKey
          })
        });

        const data = await response.json();

        if (data.success) {
          await sendPostToBackend(data.post, platform);
          console.log(`Auto-posted to ${platform}`);
        }

      } catch (platformError) {
        console.error(`Auto-post failed for ${platform}:`, platformError);
      }
    }

    showNotification(
      'Auto Mode: Posts Sent! 🤖',
      `Daily posts generated and sent to ${platforms.join(', ')}`
    );

  } catch (error) {
    console.error('Auto mode post error:', error);
  }
}

// ═══════════════════════════════════════════
//   SEND POST TO BACKEND
// ═══════════════════════════════════════════
async function sendPostToBackend(content, platform) {
  try {
    const result     = await chrome.storage.local.get(['backendUrl']);
    const backendUrl = result.backendUrl || DEFAULT_BACKEND;

    const response = await fetch(`${backendUrl}/post`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, platform })
    });

    const data = await response.json();
    return data.success === true;

  } catch (error) {
    console.error('Send post error:', error);
    return false;
  }
}

// ═══════════════════════════════════════════
//   DESKTOP NOTIFICATIONS
// ═══════════════════════════════════════════
function showNotification(title, message) {
  chrome.notifications.create({
    type:    'basic',
    iconUrl: 'icons/icon128.png',
    title:   title,
    message: message,
    priority: 2
  });
}

// ═══════════════════════════════════════════
//   HELPER — INCREMENT STAT
// ═══════════════════════════════════════════
async function incrementStat(type) {
  try {
    const result = await chrome.storage.local.get(['stats']);
    const stats  = result.stats || { posts: 0, scheduled: 0, generated: 0 };
    stats[type]  = (stats[type] || 0) + 1;
    await chrome.storage.local.set({ stats });
  } catch (error) {
    console.error('Error updating stat:', error);
  }
}

// ═══════════════════════════════════════════
//   GET STATUS (for popup status check)
// ═══════════════════════════════════════════
async function getStatus() {
  const result = await chrome.storage.local.get([
    'autoMode', 'stats', 'scheduledPosts'
  ]);

  return {
    autoMode:       result.autoMode || false,
    stats:          result.stats    || { posts: 0, scheduled: 0, generated: 0 },
    pendingPosts:   (result.scheduledPosts || [])
                    .filter(p => p.status === 'pending').length
  };
}

console.log('AutoSocial AI background service worker started ✅');