// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — ANALYTICS MODULE
//   Zentic Studio
// ═══════════════════════════════════════════

const fs   = require('fs').promises;
const path = require('path');

const DATA_FILE = path.join(__dirname, 'analytics_data.json');

// ═══════════════════════════════════════════
//   INITIALIZE DATA FILE
// ═══════════════════════════════════════════
async function initDataFile() {
  try {
    await fs.access(DATA_FILE);
  } catch {
    // File doesn't exist, create it
    const initial = {
      generations: [],
      posts:       [],
      createdAt:   new Date().toISOString()
    };
    await fs.writeFile(DATA_FILE, JSON.stringify(initial, null, 2));
    console.log('Analytics data file created');
  }
}

// ═══════════════════════════════════════════
//   LOG GENERATION EVENT
// ═══════════════════════════════════════════
async function logGeneration(data) {
  try {
    await initDataFile();
    const raw      = await fs.readFile(DATA_FILE, 'utf8');
    const db       = JSON.parse(raw);

    db.generations.push({
      id:          Date.now().toString(),
      platform:    data.platform,
      contentType: data.contentType,
      topic:       data.topic,
      timestamp:   data.timestamp
    });

    // Keep last 500 records only
    if (db.generations.length > 500) {
      db.generations = db.generations.slice(-500);
    }

    await fs.writeFile(DATA_FILE, JSON.stringify(db, null, 2));

  } catch (error) {
    console.error('Analytics log error:', error.message);
  }
}

// ═══════════════════════════════════════════
//   LOG POST EVENT
// ═══════════════════════════════════════════
async function logPost(data) {
  try {
    await initDataFile();
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const db  = JSON.parse(raw);

    db.posts.push({
      id:             Date.now().toString(),
      platform:       data.platform,
      contentPreview: data.contentPreview,
      status:         data.status,
      timestamp:      data.timestamp
    });

    // Keep last 500 records
    if (db.posts.length > 500) {
      db.posts = db.posts.slice(-500);
    }

    await fs.writeFile(DATA_FILE, JSON.stringify(db, null, 2));

  } catch (error) {
    console.error('Analytics post log error:', error.message);
  }
}

// ═══════════════════════════════════════════
//   GET ANALYTICS SUMMARY
// ═══════════════════════════════════════════
async function getAnalytics() {
  try {
    await initDataFile();
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const db  = JSON.parse(raw);

    // Build summary
    const summary = {
      totalGenerated: db.generations.length,
      totalPosted:    db.posts.length,

      byPlatform: {
        linkedin: {
          generated: db.generations.filter(g => g.platform === 'linkedin').length,
          posted:    db.posts.filter(p => p.platform === 'linkedin').length
        },
        twitter: {
          generated: db.generations.filter(g => g.platform === 'twitter').length,
          posted:    db.posts.filter(p => p.platform === 'twitter').length
        },
        facebook: {
          generated: db.generations.filter(g => g.platform === 'facebook').length,
          posted:    db.posts.filter(p => p.platform === 'facebook').length
        }
      },

      recentPosts:    db.posts.slice(-10).reverse(),
      lastUpdated:    new Date().toISOString()
    };

    return summary;

  } catch (error) {
    console.error('Get analytics error:', error.message);
    return { error: error.message };
  }
}

module.exports = { logGeneration, logPost, getAnalytics };