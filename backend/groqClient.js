// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — GROQ AI CLIENT
//   Zentic Studio
//   Handles all AI generation via Groq API
// ═══════════════════════════════════════════

const axios = require('axios');

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL   = 'llama-3.3-70b-versatile';

// ═══════════════════════════════════════════
//   PLATFORM PROMPTS
//   Each platform has its own style guide
// ═══════════════════════════════════════════
const PLATFORM_STYLES = {

  linkedin: {
    style: 'professional, story-driven, value-packed',
    format: `
- Start with a strong hook (1 line)
- Tell a short story or insight (2-3 paragraphs)  
- End with a lesson or call to action
- Add 3-5 relevant hashtags at the end
- Use line breaks for readability
- Length: 150-300 words
    `,
    tone: 'professional yet personal, like a trusted mentor'
  },

  twitter: {
    style: 'concise, punchy, high-impact',
    format: `
- Maximum 280 characters for single tweet
- OR write a thread (3-5 tweets) numbered like 1/ 2/ 3/
- Start with a powerful first line that hooks
- Each tweet must stand alone
- End with relevant hashtags (2-3 max)
- Length: under 280 chars per tweet
    `,
    tone: 'bold, direct, thought-provoking'
  },

  facebook: {
    style: 'conversational, community-focused, engaging',
    format: `
- Start with a relatable question or statement
- Write in a friendly, conversational tone
- Include a personal story or experience
- Ask a question at the end to drive comments
- Add 2-3 hashtags
- Length: 100-200 words
    `,
    tone: 'warm, friendly, community-oriented'
  }
};

// ═══════════════════════════════════════════
//   CONTENT TYPE PROMPTS
// ═══════════════════════════════════════════
const CONTENT_TYPES = {
  skill_sharing:  'Share a specific skill, tip, or technique you have learned',
  journey_update: 'Share a personal update about your professional journey',
  industry_trend: 'Discuss a current trend or development in the industry',
  storytelling:   'Tell a compelling story with a lesson or insight',
  educational:    'Teach something valuable in a clear, digestible way'
};

// ═══════════════════════════════════════════
//   GENERATE POST
//   Main function called by server.js
// ═══════════════════════════════════════════
async function generatePost({
  topic,
  platform,
  contentType,
  userName,
  userNiche,
  apiKey
}) {
  const platformStyle = PLATFORM_STYLES[platform] || PLATFORM_STYLES.linkedin;
  const contentGoal   = CONTENT_TYPES[contentType] || CONTENT_TYPES.skill_sharing;

  // Build the AI prompt
  const prompt = buildPrompt({
    topic,
    platform,
    platformStyle,
    contentGoal,
    userName,
    userNiche
  });

  console.log(`Calling Groq API for ${platform} post...`);

  try {
    const response = await axios.post(
      GROQ_API_URL,
      {
        model:       GROQ_MODEL,
        messages: [
          {
            role:    'system',
            content: buildSystemPrompt(userName, userNiche)
          },
          {
            role:    'user',
            content: prompt
          }
        ],
        max_tokens:  600,
        temperature: 0.8  // Creative but focused
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type':  'application/json'
        },
        timeout: 30000 // 30 second timeout
      }
    );

    const generatedText = response.data.choices[0].message.content.trim();
    console.log('Groq API response received ✅');
    return generatedText;

  } catch (error) {
    if (error.response) {
      // API returned an error
      const status  = error.response.status;
      const message = error.response.data?.error?.message || 'API Error';

      if (status === 401) throw new Error('Invalid Groq API key. Check Settings.');
      if (status === 429) throw new Error('Rate limit exceeded. Try again in a moment.');
      if (status === 400) throw new Error('Bad request: ' + message);

      throw new Error(`Groq API error ${status}: ${message}`);
    }

    if (error.code === 'ECONNABORTED') {
      throw new Error('Request timed out. Check your internet connection.');
    }

    throw new Error('Failed to connect to Groq API: ' + error.message);
  }
}

// ═══════════════════════════════════════════
//   BUILD SYSTEM PROMPT
// ═══════════════════════════════════════════
function buildSystemPrompt(userName, userNiche) {
  return `You are a world-class social media content writer and personal branding expert.

You are writing on behalf of ${userName || 'a professional'} who works in ${userNiche || 'technology'}.

Your writing style is:
- Authentic and genuine, never robotic
- Engaging and human, like a real person sharing their experience  
- Value-packed — every post teaches or inspires something
- Platform-appropriate — you know exactly how each platform works

RULES:
1. Never use generic phrases like "In today's fast-paced world"
2. Never start with "I am excited to share"
3. Write like a real human, not a marketing bot
4. Always deliver real value
5. Make the first line impossible to scroll past`;
}

// ═══════════════════════════════════════════
//   BUILD USER PROMPT
// ═══════════════════════════════════════════
function buildPrompt({
  topic,
  platform,
  platformStyle,
  contentGoal,
  userName,
  userNiche
}) {
  return `Write a ${platform} post for ${userName} who works in ${userNiche}.

TOPIC: ${topic}

CONTENT GOAL: ${contentGoal}

PLATFORM STYLE: ${platformStyle.style}
TONE: ${platformStyle.tone}

FORMAT REQUIREMENTS:
${platformStyle.format}

Write ONLY the post content. No explanations, no "here is your post:", just the raw post text ready to copy and publish.`;
}

// ═══════════════════════════════════════════
//   ANALYZE PROFILE
// ═══════════════════════════════════════════
async function analyzeProfile({ profileUrl, platform, apiKey }) {
  const prompt = `You are a social media analyst.

A user has shared their ${platform} profile URL: ${profileUrl}

Based on the platform and URL, provide a strategic content analysis with:

1. AUDIENCE TYPE: Who likely follows this type of profile
2. CONTENT STRATEGY: What content works best for this niche
3. POSTING FREQUENCY: Recommended posts per week
4. BEST TIMES: When to post for maximum engagement
5. CONTENT PILLARS: 5 topic categories to post about
6. WEAKNESSES TO AVOID: Common mistakes in this niche
7. QUICK WINS: 3 things to do immediately to improve

Format as a clear, actionable report.`;

  try {
    const response = await axios.post(
      GROQ_API_URL,
      {
        model:    GROQ_MODEL,
        messages: [
          { role: 'user', content: prompt }
        ],
        max_tokens:  800,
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

    return response.data.choices[0].message.content.trim();

  } catch (error) {
    throw new Error('Profile analysis failed: ' + error.message);
  }
}

module.exports = { generatePost, analyzeProfile };