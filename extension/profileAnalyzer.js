// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — PROFILE ANALYZER
//   Zentic Studio
//   AI-powered social media profile analysis
// ═══════════════════════════════════════════

// ═══════════════════════════════════════════
//   MAIN ANALYZE FUNCTION
// ═══════════════════════════════════════════
async function analyzeProfile({
  platform,
  profileUrl,
  bio,
  niche,
  goal,
  backendUrl,
  groqApiKey
}) {
  const response = await fetch(`${backendUrl}/analyze-profile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      platform,
      profileUrl,
      bio,
      niche,
      goal,
      groqApiKey
    })
  });

  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }

  const data = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'Analysis failed');
  }

  return data.analysis;
}

// ═══════════════════════════════════════════
//   PARSE AI RESPONSE INTO STRUCTURED DATA
// ═══════════════════════════════════════════
function parseAnalysis(rawText) {
  const analysis = {
    score:      75,
    verdict:    'Good Profile',
    audience:   '',
    pillars:    [],
    weaknesses: '',
    quickWins:  '',
    bestTimes:  [],
    strategy:   ''
  };

  try {
    // Extract score
    const scoreMatch = rawText.match(/SCORE[:\s]+(\d+)/i);
    if (scoreMatch) {
      analysis.score = Math.min(100, Math.max(0, parseInt(scoreMatch[1])));
    }

    // Determine verdict based on score
    if (analysis.score >= 85)      analysis.verdict = '🔥 Excellent Profile!';
    else if (analysis.score >= 70) analysis.verdict = '✅ Good Profile';
    else if (analysis.score >= 50) analysis.verdict = '⚡ Needs Work';
    else                           analysis.verdict = '🚨 Needs Major Improvement';

    // Extract audience section
    analysis.audience   = extractSection(rawText, 'AUDIENCE');

    // Extract content pillars
    const pillarsText   = extractSection(rawText, 'PILLARS');
    analysis.pillars    = parsePillars(pillarsText);

    // Extract weaknesses
    analysis.weaknesses = extractSection(rawText, 'WEAKNESSES');

    // Extract quick wins
    analysis.quickWins  = extractSection(rawText, 'QUICK WINS');

    // Extract best times
    const timesText     = extractSection(rawText, 'BEST TIMES');
    analysis.bestTimes  = parseBestTimes(timesText);

    // Extract strategy
    analysis.strategy   = extractSection(rawText, 'STRATEGY');

    // Fallback — use raw text if parsing fails
    if (!analysis.audience && !analysis.strategy) {
      analysis.strategy = rawText;
    }

  } catch (error) {
    console.error('Parse error:', error);
    analysis.strategy = rawText;
  }

  return analysis;
}

// ═══════════════════════════════════════════
//   HELPER: EXTRACT SECTION FROM TEXT
// ═══════════════════════════════════════════
function extractSection(text, sectionName) {
  const patterns = [
    new RegExp(`${sectionName}[:\\s]+([^\\n]+(?:\\n(?![A-Z]{3,})[^\\n]+)*)`, 'i'),
    new RegExp(`##?\\s*${sectionName}[:\\s]*\\n([\\s\\S]*?)(?=\\n##?\\s*[A-Z]|$)`, 'i'),
    new RegExp(`\\*\\*${sectionName}\\*\\*[:\\s]*([\\s\\S]*?)(?=\\*\\*[A-Z]|$)`, 'i')
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1] && match[1].trim().length > 5) {
      return match[1].trim();
    }
  }
  return '';
}

// ═══════════════════════════════════════════
//   HELPER: PARSE CONTENT PILLARS
// ═══════════════════════════════════════════
function parsePillars(text) {
  if (!text) return [];

  const pillars = [];

  // Match numbered items: 1. Something or 1) Something
  const numbered = text.match(/\d+[.)]\s*([^\n]+)/g);
  if (numbered) {
    numbered.slice(0, 5).forEach(item => {
      const clean = item.replace(/^\d+[.)]\s*/, '').trim();
      if (clean) pillars.push(clean);
    });
    return pillars;
  }

  // Match bullet points
  const bullets = text.match(/[-•*]\s*([^\n]+)/g);
  if (bullets) {
    bullets.slice(0, 5).forEach(item => {
      const clean = item.replace(/^[-•*]\s*/, '').trim();
      if (clean) pillars.push(clean);
    });
    return pillars;
  }

  // Split by newlines as fallback
  const lines = text.split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 3)
    .slice(0, 5);

  return lines;
}

// ═══════════════════════════════════════════
//   HELPER: PARSE BEST TIMES
// ═══════════════════════════════════════════
function parseBestTimes(text) {
  if (!text) {
    return [
      { time: '8:00 AM',  label: 'Morning'   },
      { time: '12:00 PM', label: 'Lunch'     },
      { time: '6:00 PM',  label: 'Evening'   }
    ];
  }

  const times = [];
  const timePattern = /(\d{1,2}(?::\d{2})?\s*(?:AM|PM))/gi;
  const matches     = text.match(timePattern);

  if (matches) {
    const labels = ['Morning', 'Afternoon', 'Evening', 'Night'];
    matches.slice(0, 3).forEach((time, i) => {
      times.push({ time: time.trim(), label: labels[i] || '' });
    });
  }

  return times.length > 0 ? times : [
    { time: '8:00 AM',  label: 'Morning' },
    { time: '12:00 PM', label: 'Lunch'   },
    { time: '6:00 PM',  label: 'Evening' }
  ];
}

export { analyzeProfile, parseAnalysis };