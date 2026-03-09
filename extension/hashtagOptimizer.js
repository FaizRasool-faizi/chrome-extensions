// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — HASHTAG OPTIMIZER
//   Zentic Studio
//   AI-powered hashtag generation per platform
// ═══════════════════════════════════════════

// ── PLATFORM HASHTAG RULES ──
const PLATFORM_RULES = {
  linkedin: {
    total:       5,
    trending:    2,
    niche:       2,
    branded:     1,
    rule:        '3-5 hashtags max. More looks spammy on LinkedIn.',
    placement:   'End of post, after the main content',
    avoidOver:   5
  },
  twitter: {
    total:       3,
    trending:    1,
    niche:       1,
    branded:     1,
    rule:        '2-3 hashtags max. Inline or at end.',
    placement:   'Inline within text or at the end',
    avoidOver:   3
  },
  facebook: {
    total:       4,
    trending:    1,
    niche:       2,
    branded:     1,
    rule:        '2-4 hashtags. Facebook users prefer fewer.',
    placement:   'End of post',
    avoidOver:   5
  }
};

// ── REACH ESTIMATES ──
const REACH_ESTIMATES = {
  mega:   { min: 1000000, label: '1M+',   type: 'trending' },
  large:  { min: 100000,  label: '100K+', type: 'trending' },
  medium: { min: 10000,   label: '10K+',  type: 'niche'    },
  small:  { min: 1000,    label: '1K+',   type: 'niche'    },
  micro:  { min: 100,     label: '100+',  type: 'branded'  }
};

// ═══════════════════════════════════════════
//   MAIN OPTIMIZE FUNCTION
// ═══════════════════════════════════════════
async function optimizeHashtags({
  postContent,
  platform,
  niche,
  brand,
  backendUrl,
  groqApiKey
}) {
  const response = await fetch(`${backendUrl}/optimize-hashtags`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      postContent,
      platform,
      niche,
      brand,
      groqApiKey
    })
  });

  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }

  const data = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'Hashtag optimization failed');
  }

  return data.hashtags;
}

// ═══════════════════════════════════════════
//   PARSE HASHTAG RESPONSE
// ═══════════════════════════════════════════
function parseHashtags(rawText, platform) {
  const rules  = PLATFORM_RULES[platform] || PLATFORM_RULES.linkedin;
  const result = {
    trending: [],
    niche:    [],
    branded:  [],
    all:      [],
    score:    0,
    estimatedReach: '0'
  };

  try {
    // Try JSON parse first
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);

      result.trending = formatHashtags(
        parsed.trending || [], 'trending'
      );
      result.niche    = formatHashtags(
        parsed.niche    || [], 'niche'
      );
      result.branded  = formatHashtags(
        parsed.branded  || [], 'branded'
      );

    } else {
      // Fallback: extract hashtags from text
      result.trending = extractHashtagSection(rawText, 'TRENDING', 'trending');
      result.niche    = extractHashtagSection(rawText, 'NICHE',    'niche');
      result.branded  = extractHashtagSection(rawText, 'BRANDED',  'branded');
    }

    // Build combined list
    result.all = [
      ...result.trending,
      ...result.niche,
      ...result.branded
    ];

    // Calculate score (0-100)
    const totalCount  = result.all.length;
    const idealCount  = rules.total;
    const countScore  = Math.max(0, 100 - Math.abs(totalCount - idealCount) * 15);
    result.score      = Math.min(100, Math.round(countScore));

    // Estimate reach
    result.estimatedReach = estimateReach(result.trending.length);

  } catch (error) {
    console.error('Hashtag parse error:', error);
    // Return raw hashtags extracted from text
    const allHashtags = rawText.match(/#\w+/g) || [];
    result.all = allHashtags.slice(0, rules.total).map(h => ({
      tag:   h,
      type:  'niche',
      reach: '10K+'
    }));
    result.niche = result.all;
  }

  return result;
}

// ═══════════════════════════════════════════
//   FORMAT HASHTAGS WITH METADATA
// ═══════════════════════════════════════════
function formatHashtags(tags, type) {
  const reachMap = {
    trending: ['500K+', '1M+',  '200K+', '800K+'],
    niche:    ['15K+',  '8K+',  '25K+',  '12K+' ],
    branded:  ['500+',  '200+', '1K+',   '300+' ]
  };

  return tags.slice(0, 4).map((tag, i) => {
    // Clean tag — ensure starts with #
    const cleanTag = tag.startsWith('#') ? tag : `#${tag}`;
    return {
      tag:   cleanTag,
      type:  type,
      reach: reachMap[type][i % reachMap[type].length]
    };
  });
}

// ═══════════════════════════════════════════
//   EXTRACT HASHTAG SECTION FROM TEXT
// ═══════════════════════════════════════════
function extractHashtagSection(text, sectionName, type) {
  const pattern = new RegExp(
    `${sectionName}[:\\s]+([\\s\\S]*?)(?=\\n[A-Z]+:|$)`, 'i'
  );
  const match   = text.match(pattern);

  if (match) {
    const tags = match[1].match(/#\w+/g) || [];
    return formatHashtags(tags, type);
  }
  return [];
}

// ═══════════════════════════════════════════
//   ESTIMATE REACH
// ═══════════════════════════════════════════
function estimateReach(trendingCount) {
  if (trendingCount >= 2) return '2M+';
  if (trendingCount === 1) return '500K+';
  return '50K+';
}

// ═══════════════════════════════════════════
//   GET PLATFORM RULES
// ═══════════════════════════════════════════
function getPlatformRules(platform) {
  return PLATFORM_RULES[platform] || PLATFORM_RULES.linkedin;
}

export { optimizeHashtags, parseHashtags, getPlatformRules };