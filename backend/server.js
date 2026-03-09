// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — EXPRESS BACKEND SERVER
//   Zentic Studio
// ═══════════════════════════════════════════

require('dotenv').config();

const express    = require('express');
const cors       = require('cors');
const groqClient = require('./groqClient');
const analytics  = require('./analytics');
const scheduler  = require('./scheduler');

const app  = express();
const PORT = process.env.PORT || 3000;

// ═══════════════════════════════════════════
//   MIDDLEWARE
// ═══════════════════════════════════════════
app.use(cors({
  origin: '*', // Allow Chrome extension
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logger
app.use((req, res, next) => {
  const time = new Date().toLocaleTimeString();
  console.log(`[${time}] ${req.method} ${req.path}`);
  next();
});

// ═══════════════════════════════════════════
//   ROUTE 1 — HEALTH CHECK
//   GET /health
//   Used by popup to check if server is running
// ═══════════════════════════════════════════
app.get('/health', (req, res) => {
  res.json({
    success: true,
    status:  'AutoSocial AI Backend is running!',
    version: '1.0.0',
    time:    new Date().toISOString()
  });
});

// ═══════════════════════════════════════════
//   ROUTE 2 — GENERATE POST
//   POST /generate
//   Uses Groq AI to generate social media post
// ═══════════════════════════════════════════
app.post('/generate', async (req, res) => {
  try {
    const {
      topic,
      platform,
      contentType,
      userName,
      userNiche,
      groqApiKey
    } = req.body;

    // Validation
    if (!topic) {
      return res.status(400).json({
        success: false,
        error:   'Topic is required'
      });
    }

    if (!platform) {
      return res.status(400).json({
        success: false,
        error:   'Platform is required'
      });
    }

    // Use key from request OR from .env
    const apiKey = groqApiKey || process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(400).json({
        success: false,
        error:   'Groq API key not configured. Add it in Settings.'
      });
    }

    console.log(`Generating ${contentType} post for ${platform}...`);
    console.log(`Topic: ${topic}`);

    // Generate post using Groq AI
    const post = await groqClient.generatePost({
      topic,
      platform,
      contentType,
      userName:  userName  || 'Professional',
      userNiche: userNiche || 'Technology',
      apiKey
    });

    // Log to analytics
    await analytics.logGeneration({
      platform,
      contentType,
      topic,
      timestamp: new Date().toISOString()
    });

    res.json({
      success:  true,
      post:     post,
      platform: platform,
      topic:    topic
    });

  } catch (error) {
    console.error('Generate error:', error.message);
    res.status(500).json({
      success: false,
      error:   error.message || 'Failed to generate post'
    });
  }
});

// ═══════════════════════════════════════════
//   ROUTE 3 — POST TO SOCIAL MEDIA
//   POST /post
//   Receives content and platform, sends the post
// ═══════════════════════════════════════════
app.post('/post', async (req, res) => {
  try {
    const { content, platform } = req.body;

    if (!content || !platform) {
      return res.status(400).json({
        success: false,
        error:   'Content and platform are required'
      });
    }

    console.log(`Posting to ${platform}...`);
    console.log(`Content preview: ${content.substring(0, 60)}...`);

    // Log to analytics
    await analytics.logPost({
      platform,
      contentPreview: content.substring(0, 100),
      timestamp:      new Date().toISOString(),
      status:         'sent'
    });

    // NOTE: Real social media posting requires OAuth tokens
    // For now we log it and confirm success
    // We will add real posting in a future step

    res.json({
      success:   true,
      platform:  platform,
      message:   `Post logged for ${platform}. Auto-fill via content script active.`,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Post error:', error.message);
    res.status(500).json({
      success: false,
      error:   error.message
    });
  }
});

// ═══════════════════════════════════════════
//   ROUTE 4 — GET ANALYTICS
//   GET /analytics
// ═══════════════════════════════════════════
app.get('/analytics', async (req, res) => {
  try {
    const data = await analytics.getAnalytics();
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ═══════════════════════════════════════════
//   ROUTE 5 — ANALYZE PROFILE
//   POST /analyze
// ═══════════════════════════════════════════
app.post('/analyze', async (req, res) => {
  try {
    const { profileUrl, platform, groqApiKey } = req.body;

    if (!profileUrl || !platform) {
      return res.status(400).json({
        success: false,
        error:   'Profile URL and platform required'
      });
    }

    const apiKey = groqApiKey || process.env.GROQ_API_KEY;

    const analysis = await groqClient.analyzeProfile({
      profileUrl,
      platform,
      apiKey
    });

    res.json({ success: true, analysis });

  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ═══════════════════════════════════════════
//   ROUTE 6 — ADD TO QUEUE
//   POST /schedule
// ═══════════════════════════════════════════
app.post('/schedule', async (req, res) => {
  try {
    const { content, platform, scheduledTime } = req.body;

    if (!content || !platform || !scheduledTime) {
      return res.status(400).json({
        success: false,
        error:   'content, platform and scheduledTime are required'
      });
    }

    const queueItem = await scheduler.addToQueue({
      content,
      platform,
      scheduledTime
    });

    res.json({
      success:   true,
      message:   `Post scheduled for ${new Date(scheduledTime).toLocaleString()}`,
      queueItem
    });

  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ═══════════════════════════════════════════
//   ROUTE 7 — GET QUEUE STATS
//   GET /queue
// ═══════════════════════════════════════════
app.get('/queue', async (req, res) => {
  try {
    const stats   = await scheduler.getQueueStats();
    const pending = await scheduler.getPendingQueue();

    res.json({
      success: true,
      stats,
      pending: pending.slice(0, 20) // Last 20 pending
    });

  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ═══════════════════════════════════════════
//   ROUTE 8 — AUTO MODE GENERATE
//   POST /auto-generate
// ═══════════════════════════════════════════
app.post('/auto-generate', async (req, res) => {
  try {
    const settings = req.body;
    const results  = await scheduler.generateDailyPosts(settings);

    res.json({
      success: true,
      results
    });

  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ═══════════════════════════════════════════
//   ROUTE 9 — ENHANCE IMAGE PROMPT
//   POST /enhance-prompt
//   Uses Groq AI to improve image prompts
// ═══════════════════════════════════════════
app.post('/enhance-prompt', async (req, res) => {
  try {
    const { topic, style, platform } = req.body;

    if (!topic) {
      return res.status(400).json({
        success: false,
        error: 'Topic is required'
      });
    }

    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      // Return basic prompt if no key
      return res.json({
        success: true,
        prompt: `${topic}, ${style}, professional social media image, high quality`
      });
    }

    const axios   = require('axios');
    const response = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'system',
            content: `You are an expert at writing image generation prompts.
Convert user topics into detailed, vivid image prompts for AI art generation.
Return ONLY the prompt text, nothing else.
Keep it under 200 characters.
Focus on visual elements, lighting, composition, and style.`
          },
          {
            role: 'user',
            content: `Create an image generation prompt for:
Topic: ${topic}
Style: ${style}
Platform: ${platform}
Use for social media post image.`
          }
        ],
        max_tokens:  150,
        temperature: 0.7
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type':  'application/json'
        }
      }
    );

    const enhancedPrompt = response.data.choices[0].message.content.trim();

    res.json({
      success: true,
      prompt:  enhancedPrompt
    });

  } catch (error) {
    console.error('Prompt enhance error:', error.message);
    res.json({
      success: true,
      prompt:  `${req.body.topic}, professional, high quality, social media`
    });
  }
});

// ═══════════════════════════════════════════
//   ROUTE 10 — ANALYZE PROFILE
//   POST /analyze-profile
// ═══════════════════════════════════════════
app.post('/analyze-profile', async (req, res) => {
  try {
    const {
      platform,
      profileUrl,
      bio,
      niche,
      goal,
      groqApiKey
    } = req.body;

    if (!platform) {
      return res.status(400).json({
        success: false,
        error: 'Platform is required'
      });
    }

    const apiKey = groqApiKey || process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(400).json({
        success: false,
        error: 'Groq API key required'
      });
    }

    const axios = require('axios');

    const systemPrompt = `You are a world-class social media strategist and personal branding expert.
You have analyzed thousands of profiles and know exactly what makes content go viral.
You give brutally honest, actionable advice that gets real results.
      Always be specific, never generic.`;

    const platformContext = {
      linkedin: {
        metrics: 'connections count, profile views, post impressions, engagement rate',
        unique:  'headline, about section, featured section, skills endorsements, recommendations',
        style:   'professional storytelling, career insights, industry expertise'
      },
      twitter: {
        metrics: 'followers count, tweet frequency, retweet rate, reply engagement',
        unique:  'bio link, pinned tweet, tweet threads, hashtag usage',
        style:   'punchy threads, hot takes, real-time commentary'
      },
      facebook: {
        metrics: 'page likes, post reach, comment rate, share rate, story views',
        unique:  'page category, about section, CTA button, reviews, events',
        style:   'community building, personal stories, discussion posts'
      }
    };

    const ctx = platformContext[platform] || platformContext.linkedin;

    const userPrompt = `You are analyzing a ${platform.toUpperCase()} profile.
      This is SPECIFICALLY for ${platform} — NOT a generic social media analysis.

      PROFILE DETAILS:
      - Platform: ${platform.toUpperCase()}
      - Profile URL: ${profileUrl || 'Not provided'}
      - Bio/Description: ${bio || 'Not provided'}
      - Industry/Niche: ${niche || 'General'}
      - Primary Goal: ${goal}

      PLATFORM-SPECIFIC CONTEXT for ${platform}:
      - Key metrics on ${platform}: ${ctx.metrics}
      - Unique ${platform} features to optimize: ${ctx.unique}
      - Content style that works on ${platform}: ${ctx.style}

      IMPORTANT RULES:
      1. Score MUST reflect ${platform}-specific best practices
      2. Content pillars MUST be different from other platforms
      3. Weaknesses MUST be specific to ${platform} features
      4. Quick wins MUST reference actual ${platform} UI features
      5. Strategy MUST match how ${platform} algorithm works

      SCORING CRITERIA for ${platform}:
      - Profile completeness for ${platform}: 25 points
      - Content strategy clarity: 25 points  
      - Audience targeting specificity: 25 points
      - Goal-platform alignment: 25 points
      Be STRICT and HONEST with scoring.

      Provide analysis in this EXACT format:

      SCORE: [strict 0-100 based on ${platform} criteria above]

      AUDIENCE:
      [Describe SPECIFICALLY who uses ${platform} and would follow this profile. Include their ${platform}-specific behavior patterns. Be different from other platforms.]

      PILLARS:
      1. [${platform}-specific content pillar - what works on THIS platform]
      2. [${platform}-specific content pillar]
      3. [${platform}-specific content pillar]
      4. [${platform}-specific content pillar]
      5. [${platform}-specific content pillar]

      WEAKNESSES:
      - [Specific ${platform} feature or metric that needs improvement]
      - [Another ${platform}-specific weakness]
      - [Third weakness specific to ${platform} algorithm or culture]

      QUICK WINS:
      - [Action specific to ${platform} UI — e.g. "Pin your best tweet" for Twitter]
      - [Another ${platform}-specific action]
      - [Third ${platform}-specific quick win]

      BEST TIMES:
      [Best 3 times to post on ${platform} specifically - research-backed]

      STRATEGY:
    [${platform}-SPECIFIC strategy. Mention ${platform} algorithm, ${platform} features, and ${platform} user behavior. This should read completely differently from a LinkedIn vs Facebook vs Twitter strategy.]`;

    const response = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: userPrompt   }
        ],
        max_tokens:  1000,
        temperature: 0.7
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type':  'application/json'
        },
        timeout: 30000
      }
    );

    const analysisText = response.data.choices[0].message.content.trim();

    console.log('Profile analysis complete for:', platform);

    await analytics.logGeneration({
      platform,
      contentType: 'profile_analysis',
      topic:       `Profile analysis - ${goal}`,
      timestamp:   new Date().toISOString()
    });

    res.json({
      success:  true,
      analysis: analysisText,
      platform,
      analyzedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Analyze profile error:', error.message);
    res.status(500).json({
      success: false,
      error:   error.message
    });
  }
});

// ═══════════════════════════════════════════
//   ROUTE 11 — OPTIMIZE HASHTAGS
//   POST /optimize-hashtags
// ═══════════════════════════════════════════
app.post('/optimize-hashtags', async (req, res) => {
  try {
    const {
      postContent,
      platform,
      niche,
      brand,
      groqApiKey
    } = req.body;

    if (!postContent) {
      return res.status(400).json({
        success: false,
        error: 'Post content is required'
      });
    }

    const apiKey = groqApiKey || process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(400).json({
        success: false,
        error: 'Groq API key required'
      });
    }

    const platformRules = {
      linkedin: {
        total: 5, rule: '3-5 hashtags, professional tone',
        trending: 2, niche: 2, branded: 1
      },
      twitter: {
        total: 3, rule: '2-3 hashtags maximum',
        trending: 1, niche: 1, branded: 1
      },
      facebook: {
        total: 4, rule: '2-4 hashtags, community focused',
        trending: 1, niche: 2, branded: 1
      }
    };

    const rules = platformRules[platform] || platformRules.linkedin;
    const axios = require('axios');

    const prompt = `You are a social media hashtag expert.
Analyze this ${platform.toUpperCase()} post and generate the PERFECT hashtags.

POST CONTENT:
"${postContent.substring(0, 500)}"

DETAILS:
- Platform: ${platform.toUpperCase()}
- Niche: ${niche || 'Technology'}
- Brand name: ${brand || 'none'}
- Platform rule: ${rules.rule}

Generate EXACTLY this structure in JSON:
{
  "trending": ["hashtag1", "hashtag2"],
  "niche": ["hashtag3", "hashtag4"],
  "branded": ["hashtag5"]
}

RULES:
- trending: ${rules.trending} hashtags — popular, high-volume tags related to post topic
- niche: ${rules.niche} hashtags — specific to ${niche || 'technology'} community
- branded: 1 hashtag — ${brand ? `use #${brand.replace(/\s+/g, '')}` : 'create one from the niche'}
- Total: exactly ${rules.total} hashtags
- Each hashtag: no spaces, CamelCase preferred
- MUST be relevant to the actual post content
- For ${platform}: ${rules.rule}
- NO generic hashtags like #technology #business #tips
- Make them SPECIFIC and SEARCHABLE

Return ONLY the JSON object, nothing else.`;

    const response = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role:    'system',
            content: 'You are a hashtag optimization expert. Always respond with valid JSON only.'
          },
          {
            role:    'user',
            content: prompt
          }
        ],
        max_tokens:  300,
        temperature: 0.6
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type':  'application/json'
        },
        timeout: 30000
      }
    );

    const rawResponse = response.data.choices[0].message.content.trim();
    console.log('Hashtag optimization complete for:', platform);

    res.json({
      success:  true,
      hashtags: rawResponse,
      platform: platform
    });

  } catch (error) {
    console.error('Hashtag optimize error:', error.message);
    res.status(500).json({
      success: false,
      error:   error.message
    });
  }
});

// ═══════════════════════════════════════════
//   404 HANDLER
// ═══════════════════════════════════════════
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error:   `Route ${req.method} ${req.path} not found`
  });
});

// ═══════════════════════════════════════════
//   ERROR HANDLER
// ═══════════════════════════════════════════
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error:   'Internal server error'
  });
});

// ═══════════════════════════════════════════
//   START SERVER
// ═══════════════════════════════════════════
app.listen(PORT, () => {
  console.log('');
  console.log('╔═══════════════════════════════════════╗');
  console.log('║     AutoSocial AI Backend Server      ║');
  console.log('║          Zentic Studio                ║');
  console.log('╠═══════════════════════════════════════╣');
  console.log(`║  Status:  Running                     ║`);
  console.log(`║  Port:    ${PORT}                        ║`);
  console.log(`║  Health:  /health                     ║`);
  console.log(`║  Generate:/generate                   ║`);
  console.log(`║  Post:    /post                       ║`);
  console.log('╚═══════════════════════════════════════╝');
  console.log('');

  // START SCHEDULER HERE ← ADD THIS LINE
  scheduler.startScheduler();
});

module.exports = app;