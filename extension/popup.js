// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — POPUP LOGIC
//   Zentic Studio
// ═══════════════════════════════════════════

// ── CONSTANTS ──
const DEFAULT_BACKEND = 'http://localhost:3000';
import { generateImage, downloadImage }    from './imageGenerator.js';
import { analyzeProfile, parseAnalysis }   from './profileAnalyzer.js';
import { optimizeHashtags, parseHashtags,
         getPlatformRules }                from './hashtagOptimizer.js';

// ── DOM READY ──
document.addEventListener('DOMContentLoaded', async () => {
  console.log('AutoSocial AI popup loaded');

  await loadSettings();
  await checkBackendStatus();
  await loadDashboardStats();
  await loadScheduledPosts();
  initTabs();
  initButtons();
});

// ═══════════════════════════════════════════
//   TAB SWITCHING
// ═══════════════════════════════════════════
function initTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');

      // Remove active from all
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      // Add active to clicked
      btn.classList.add('active');
      document.getElementById(`tab-${targetTab}`).classList.add('active');
    });
  });
}

// ═══════════════════════════════════════════
//   INITIALIZE ALL BUTTONS
// ═══════════════════════════════════════════
function initButtons() {

  // Generate button
  document.getElementById('generateBtn')
    .addEventListener('click', handleGenerate);

  // Copy button
  document.getElementById('copyBtn')
    .addEventListener('click', handleCopy);

  // Regenerate button
  document.getElementById('regenerateBtn')
    .addEventListener('click', handleGenerate);

  // Post Now button
  document.getElementById('postNowBtn')
    .addEventListener('click', handlePostNow);

  // Schedule from generator button
  document.getElementById('scheduleFromGenBtn')
    .addEventListener('click', handleScheduleFromGenerator);

  // Schedule button (scheduler tab)
  document.getElementById('scheduleBtn')
    .addEventListener('click', handleSchedule);

  // Save settings button
  document.getElementById('saveSettingsBtn')
    .addEventListener('click', handleSaveSettings);

  // Test connection button
  document.getElementById('testConnectionBtn')
    .addEventListener('click', checkBackendStatus);

  // Auto mode toggle
  document.getElementById('autoModeToggle')
    .addEventListener('change', handleAutoModeToggle);

  // ── IMAGE GENERATOR BUTTONS ──
  document.getElementById('generateImageBtn')
    .addEventListener('click', handleGenerateImage);

  document.getElementById('downloadImageBtn')
    .addEventListener('click', handleDownloadImage);

  document.getElementById('regenerateImageBtn')
    .addEventListener('click', handleGenerateImage);

  document.getElementById('copyPromptBtn')
    .addEventListener('click', handleCopyPrompt);

  // Show/hide HuggingFace key input
  document.getElementById('imageEngine')
    .addEventListener('change', (e) => {
      const hfGroup = document.getElementById('hfKeyGroup');
      hfGroup.style.display =
        e.target.value === 'huggingface' ? 'block' : 'none';
    });

  // ── PROFILE ANALYZER BUTTONS ──
  document.getElementById('analyzeBtn')
    .addEventListener('click', handleAnalyzeProfile);

  document.getElementById('reanalyzeBtn')
    .addEventListener('click', handleAnalyzeProfile);

  document.getElementById('applyStrategyBtn')
    .addEventListener('click', handleApplyStrategy);

  document.getElementById('copyStrategyBtn')
    .addEventListener('click', handleCopyStrategy);


  // ── HASHTAG OPTIMIZER BUTTONS ──
  document.getElementById('optimizeHashtagsBtn')
    .addEventListener('click', handleOptimizeHashtags);

  document.getElementById('copyHashtagsBtn')
    .addEventListener('click', handleCopyHashtags);

  document.getElementById('addToPostBtn')
    .addEventListener('click', handleAddHashtagsToPost);

  document.getElementById('selectAllHashtagsBtn')
    .addEventListener('click', handleSelectAllHashtags);

  // ── AUTO MODE DASHBOARD ──
  document.getElementById('autoDashToggle')
    .addEventListener('change', handleAutoDashToggle);

  document.getElementById('saveAutoConfigBtn')
    .addEventListener('click', handleSaveAutoConfig);

  document.getElementById('runAutoNowBtn')
    .addEventListener('click', handleRunAutoNow);

  // Load auto mode config
  loadAutoModeConfig();
  loadActivityLog();
  updateWeeklyStats();

  // Sync dashboard toggle with main toggle
  chrome.storage.local.get(['autoMode'], (result) => {
    const toggle = document.getElementById('autoDashToggle');
    if (toggle) toggle.checked = result.autoMode || false;
    updateAutoHeroCard(result.autoMode || false);
  });

  // Start countdown timer
  startCountdownTimer();

  // Auto-fill niche and brand from settings
  chrome.storage.local.get(['userNiche', 'userName'], (result) => {
    if (result.userNiche) {
      document.getElementById('hashtagNiche').value = result.userNiche;
    }
    if (result.userName) {
      const brand = result.userName.replace(/\s+/g, '');
      document.getElementById('hashtagBrand').value = brand;
    }
  });

  // Auto-fill URL from saved settings
  chrome.storage.local.get([
    'linkedinUrl', 'twitterHandle', 'facebookUrl',
    'userNiche'
  ], (result) => {
    if (result.linkedinUrl)
      document.getElementById('analyzeProfileUrl').value =
        result.linkedinUrl;
    if (result.userNiche)
      document.getElementById('analyzeNiche').value =
        result.userNiche;
  });


  // Update URL when platform changes
  // Update URL + show platform extras when platform changes
  document.getElementById('analyzePlatform')
    .addEventListener('change', (e) => {
      const platform = e.target.value;

      // Show/hide platform-specific fields
      document.getElementById('linkedinExtras').style.display =
        platform === 'linkedin' ? 'block' : 'none';
      document.getElementById('twitterExtras').style.display =
        platform === 'twitter'  ? 'block' : 'none';
      document.getElementById('facebookExtras').style.display =
        platform === 'facebook' ? 'block' : 'none';

      // Update URL
      chrome.storage.local.get([
        'linkedinUrl', 'twitterHandle', 'facebookUrl'
      ], (result) => {
        const urlMap = {
          linkedin: result.linkedinUrl   || '',
          twitter:  result.twitterHandle || '',
          facebook: result.facebookUrl   || ''
        };
        document.getElementById('analyzeProfileUrl').value =
          urlMap[platform] || '';
      });
  });

  // Load saved HF key
  chrome.storage.local.get(['hfApiKey'], (result) => {
    if (result.hfApiKey) {
      document.getElementById('hfApiKey').value = result.hfApiKey;
    }
  });
}

// ═══════════════════════════════════════════
//   SETTINGS — SAVE & LOAD
// ═══════════════════════════════════════════
async function loadSettings() {
  try {
    const result = await chrome.storage.local.get([
      'groqApiKey',
      'backendUrl',
      'linkedinUrl',
      'twitterHandle',
      'facebookUrl',
      'userName',
      'userNiche',
      'autoMode'
    ]);

    // Fill form fields
    if (result.groqApiKey)
      document.getElementById('groqApiKey').value = result.groqApiKey;

    if (result.backendUrl)
      document.getElementById('backendUrl').value = result.backendUrl;

    if (result.linkedinUrl) {
      document.getElementById('linkedinUrl').value = result.linkedinUrl;
      updatePlatformBadge('linkedin', true);
    }

    if (result.twitterHandle) {
      document.getElementById('twitterHandle').value = result.twitterHandle;
      updatePlatformBadge('twitter', true);
    }

    if (result.facebookUrl) {
      document.getElementById('facebookUrl').value = result.facebookUrl;
      updatePlatformBadge('facebook', true);
    }

    if (result.userName)
      document.getElementById('userName').value = result.userName;

    if (result.userNiche)
      document.getElementById('userNiche').value = result.userNiche;

    // Auto mode toggle
    if (result.autoMode) {
      document.getElementById('autoModeToggle').checked = true;
    }

  } catch (error) {
    console.error('Error loading settings:', error);
  }
}

async function handleSaveSettings() {
  const settings = {
    groqApiKey:     document.getElementById('groqApiKey').value.trim(),
    backendUrl:     document.getElementById('backendUrl').value.trim()
                    || DEFAULT_BACKEND,
    linkedinUrl:    document.getElementById('linkedinUrl').value.trim(),
    twitterHandle:  document.getElementById('twitterHandle').value.trim(),
    facebookUrl:    document.getElementById('facebookUrl').value.trim(),
    userName:       document.getElementById('userName').value.trim(),
    userNiche:      document.getElementById('userNiche').value.trim()
  };

  try {
    await chrome.storage.local.set(settings);

    // Update platform badges
    updatePlatformBadge('linkedin',  !!settings.linkedinUrl);
    updatePlatformBadge('twitter',   !!settings.twitterHandle);
    updatePlatformBadge('facebook',  !!settings.facebookUrl);

    showToast('Settings saved successfully!', 'success');

    // Test connection after saving
    await checkBackendStatus();

  } catch (error) {
    showToast('Error saving settings: ' + error.message, 'error');
  }
}

// ═══════════════════════════════════════════
//   PLATFORM BADGES
// ═══════════════════════════════════════════
function updatePlatformBadge(platform, isConnected) {
  const badge = document.getElementById(`badge-${platform}`);
  if (!badge) return;

  if (isConnected) {
    badge.textContent = 'Connected';
    badge.className = 'badge badge-connected';
  } else {
    badge.textContent = 'Disconnected';
    badge.className = 'badge badge-disconnected';
  }
}

// ═══════════════════════════════════════════
//   BACKEND CONNECTION CHECK
// ═══════════════════════════════════════════
async function checkBackendStatus() {
  const statusDot = document.getElementById('statusDot');
  const backendUrl = await getBackendUrl();

  try {
    const response = await fetch(`${backendUrl}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(3000) // 3 second timeout
    });

    if (response.ok) {
      statusDot.classList.add('online');
      statusDot.title = 'Backend: Online';
      showToast('Backend connected!', 'success');
    } else {
      throw new Error('Backend returned error');
    }

  } catch (error) {
    statusDot.classList.remove('online');
    statusDot.title = 'Backend: Offline - Start your Node.js server';
    console.log('Backend offline:', error.message);
  }
}

// ═══════════════════════════════════════════
//   AI POST GENERATOR
// ═══════════════════════════════════════════
async function handleGenerate() {
  const topic      = document.getElementById('postTopic').value.trim();
  const platform   = document.getElementById('postPlatform').value;
  const contentType = document.getElementById('contentType').value;

  // Validation
  if (!topic) {
    showToast('Please enter a topic first!', 'error');
    return;
  }

  const generateBtn    = document.getElementById('generateBtn');
  const loadingSpinner = document.getElementById('loadingSpinner');
  const outputBox      = document.getElementById('outputBox');

  // Show loading state
  generateBtn.disabled = true;
  generateBtn.textContent = 'Generating...';
  loadingSpinner.style.display = 'block';
  outputBox.style.display = 'none';

  try {
    const backendUrl = await getBackendUrl();
    const settings   = await getSettings();

    const response = await fetch(`${backendUrl}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic,
        platform,
        contentType,
        userName:  settings.userName  || 'Professional',
        userNiche: settings.userNiche || 'Technology',
        groqApiKey: settings.groqApiKey
      })
    });

    const data = await response.json();

    if (data.success) {
      // Show generated post
      document.getElementById('outputText').textContent = data.post;
      outputBox.style.display = 'block';

      // Update stats
      await incrementStat('generated');

    } else {
      showToast('Error: ' + (data.error || 'Generation failed'), 'error');
    }

  } catch (error) {
    showToast('Cannot connect to backend. Is server running?', 'error');
    console.error('Generate error:', error);

  } finally {
    // Reset button
    generateBtn.disabled = false;
    generateBtn.textContent = '✨ Generate with AI';
    loadingSpinner.style.display = 'none';
  }
}

// ═══════════════════════════════════════════
//   COPY TO CLIPBOARD
// ═══════════════════════════════════════════
async function handleCopy() {
  const text = document.getElementById('outputText').textContent;

  try {
    await navigator.clipboard.writeText(text);
    const copyBtn = document.getElementById('copyBtn');
    copyBtn.textContent = '✅ Copied!';
    setTimeout(() => {
      copyBtn.textContent = '📋 Copy';
    }, 2000);
  } catch (error) {
    showToast('Copy failed', 'error');
  }
}

// ═══════════════════════════════════════════
//   POST NOW
// ═══════════════════════════════════════════
async function handlePostNow() {
  const content  = document.getElementById('outputText').textContent;
  const platform = document.getElementById('postPlatform').value;

  if (!content) {
    showToast('No content to post!', 'error');
    return;
  }

  try {
    const backendUrl = await getBackendUrl();

    const response = await fetch(`${backendUrl}/post`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, platform })
    });

    const data = await response.json();

    if (data.success) {
      showToast(`Posted to ${platform}!`, 'success');
      await incrementStat('posts');
    } else {
      showToast('Post failed: ' + data.error, 'error');
    }

  } catch (error) {
    showToast('Cannot connect to backend!', 'error');
  }
}

// ═══════════════════════════════════════════
//   SCHEDULE FROM GENERATOR
// ═══════════════════════════════════════════
function handleScheduleFromGenerator() {
  const content  = document.getElementById('outputText').textContent;
  const platform = document.getElementById('postPlatform').value;

  // Pre-fill scheduler tab
  document.getElementById('scheduleContent').value  = content;
  document.getElementById('schedulePlatform').value = platform;

  // Switch to scheduler tab
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelector('[data-tab="scheduler"]').classList.add('active');
  document.getElementById('tab-scheduler').classList.add('active');

  showToast('Content moved to scheduler!', 'success');
}

// ═══════════════════════════════════════════
//   SCHEDULER
// ═══════════════════════════════════════════
async function handleSchedule() {
  const content   = document.getElementById('scheduleContent').value.trim();
  const platform  = document.getElementById('schedulePlatform').value;
  const dateTime  = document.getElementById('scheduleDateTime').value;

  // Validation
  if (!content) {
    showToast('Please enter post content!', 'error');
    return;
  }
  if (!dateTime) {
    showToast('Please select a date and time!', 'error');
    return;
  }

  const scheduledTime = new Date(dateTime);
  if (scheduledTime <= new Date()) {
    showToast('Please select a future date and time!', 'error');
    return;
  }

  try {
    // Save to Chrome storage
    const result = await chrome.storage.local.get(['scheduledPosts']);
    const scheduledPosts = result.scheduledPosts || [];

    const newPost = {
      id:        Date.now().toString(),
      content,
      platform,
      scheduledTime: scheduledTime.toISOString(),
      status:    'pending',
      createdAt: new Date().toISOString()
    };

    scheduledPosts.push(newPost);
    await chrome.storage.local.set({ scheduledPosts });

    // Notify background to set alarm
    chrome.runtime.sendMessage({
      type: 'SCHEDULE_POST',
      post: newPost
    });

    // Update stats
    await incrementStat('scheduled');

    // Refresh list
    await loadScheduledPosts();

    // Clear form
    document.getElementById('scheduleContent').value  = '';
    document.getElementById('scheduleDateTime').value = '';

    showToast(`Post scheduled for ${scheduledTime.toLocaleString()}!`, 'success');

    // Notify background to set alarm
    chrome.runtime.sendMessage({
      type: 'SCHEDULE_POST',
      post: newPost
    });

  } catch (error) {
    showToast('Error scheduling post: ' + error.message, 'error');
  }
}

// ═══════════════════════════════════════════
//   LOAD SCHEDULED POSTS LIST
// ═══════════════════════════════════════════
async function loadScheduledPosts() {
  const list = document.getElementById('scheduledList');

  try {
    const result = await chrome.storage.local.get(['scheduledPosts']);
    const posts  = result.scheduledPosts || [];

    // Filter only pending posts
    const pending = posts.filter(p => p.status === 'pending');

    if (pending.length === 0) {
      list.innerHTML = '<div class="empty-state">No scheduled posts yet</div>';
      return;
    }

    list.innerHTML = pending.map(post => `
      <div class="scheduled-item">
        <div class="scheduled-item-platform">
          ${getPlatformEmoji(post.platform)} ${post.platform.toUpperCase()}
        </div>
        <div class="scheduled-item-preview">
          ${post.content.substring(0, 80)}${post.content.length > 80 ? '...' : ''}
        </div>
        <div class="scheduled-item-time">
          📅 ${new Date(post.scheduledTime).toLocaleString()}
        </div>
      </div>
    `).join('');

  } catch (error) {
    list.innerHTML = '<div class="empty-state">Error loading posts</div>';
  }
}

// ═══════════════════════════════════════════
//   AUTO MODE TOGGLE
// ═══════════════════════════════════════════
async function handleAutoModeToggle(event) {
  const isEnabled = event.target.checked;

  await chrome.storage.local.set({ autoMode: isEnabled });

  // Notify background service worker
  chrome.runtime.sendMessage({
    type: 'AUTO_MODE_CHANGED',
    enabled: isEnabled
  });

  showToast(
    isEnabled ? '🚀 Auto Mode enabled!' : 'Auto Mode disabled',
    isEnabled ? 'success' : 'error'
  );
}

// ═══════════════════════════════════════════
//   DASHBOARD STATS
// ═══════════════════════════════════════════
async function loadDashboardStats() {
  try {
    const result = await chrome.storage.local.get(['stats']);
    const stats  = result.stats || { posts: 0, scheduled: 0, generated: 0 };

    document.getElementById('stat-posts').textContent     = stats.posts     || 0;
    document.getElementById('stat-scheduled').textContent = stats.scheduled || 0;
    document.getElementById('stat-generated').textContent = stats.generated || 0;

  } catch (error) {
    console.error('Error loading stats:', error);
  }
}

async function incrementStat(type) {
  try {
    const result = await chrome.storage.local.get(['stats']);
    const stats  = result.stats || { posts: 0, scheduled: 0, generated: 0 };

    stats[type] = (stats[type] || 0) + 1;
    await chrome.storage.local.set({ stats });

    // Update UI immediately
    await loadDashboardStats();

  } catch (error) {
    console.error('Error updating stats:', error);
  }
}

// ═══════════════════════════════════════════
//   HELPER FUNCTIONS
// ═══════════════════════════════════════════
async function getBackendUrl() {
  const result = await chrome.storage.local.get(['backendUrl']);
  return result.backendUrl || DEFAULT_BACKEND;
}

async function getSettings() {
  const result = await chrome.storage.local.get([
    'groqApiKey', 'userName', 'userNiche',
    'linkedinUrl', 'twitterHandle', 'facebookUrl'
  ]);
  return result;
}

function getPlatformEmoji(platform) {
  const emojis = {
    linkedin: '💼',
    twitter:  '🐦',
    facebook: '👥'
  };
  return emojis[platform] || '📱';
}

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className   = `toast toast-${type}`;
  toast.style.display = 'block';

  setTimeout(() => {
    toast.style.display = 'none';
  }, 3000);
}

// ═══════════════════════════════════════════
//   IMAGE GENERATION HANDLERS
// ═══════════════════════════════════════════

// Store last image result for download
let lastImageResult = null;
let lastImagePrompt = '';

async function handleGenerateImage() {
  const topic    = document.getElementById('imageTopic').value.trim();
  const platform = document.getElementById('imagePlatform').value;
  const style    = document.getElementById('imageStyle').value;
  const engine   = document.getElementById('imageEngine').value;
  const hfApiKey = document.getElementById('hfApiKey').value.trim();

  // Validation
  if (!topic) {
    showImageError('Please enter an image topic first!');
    return;
  }

  // Save HF key if provided
  if (hfApiKey) {
    await chrome.storage.local.set({ hfApiKey });
  }

  // Show loading state
  setImageLoadingState(true);
  hideImageError();
  document.getElementById('imagePreviewBox').style.display = 'none';

  try {
    const backendUrl = await getBackendUrl();

    console.log(`Generating image with ${engine}...`);

    const result = await generateImage({
      topic,
      platform,
      style,
      engine,
      hfApiKey,
      backendUrl
    });

    // Store for download
    lastImageResult = result;
    lastImagePrompt = result.prompt;

    // Display image
    displayGeneratedImage(result);

    // Update stats
    await incrementStat('generated');

  } catch (error) {
    console.error('Image generation error:', error);
    showImageError(error.message);

    // Auto-fallback to Pollinations if HF fails
    if (engine === 'huggingface') {
      showImageError(
        error.message + ' — Try switching to Pollinations.AI'
      );
    }

  } finally {
    setImageLoadingState(false);
  }
}

function displayGeneratedImage(result) {
  const previewBox  = document.getElementById('imagePreviewBox');
  const img         = document.getElementById('generatedImage');
  const badge       = document.getElementById('imageEngineBadge');
  const meta        = document.getElementById('imageMeta');

  // Set image
  img.src = result.url;

  // Set engine badge
  badge.textContent = result.engine;

  // Set meta info
  meta.textContent = `${result.size} • ${result.platform} • ${result.prompt.substring(0, 60)}...`;

  // Show preview box
  previewBox.style.display = 'block';

  // Smooth scroll to image
  previewBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function handleDownloadImage() {
  if (!lastImageResult) {
    showImageError('No image to download. Generate one first!');
    return;
  }

  try {
    const platform  = document.getElementById('imagePlatform').value;
    const filename  = `autosocial-${platform}-${Date.now()}.png`;

    await downloadImage(lastImageResult, filename);
    showToast('Image downloaded!', 'success');

  } catch (error) {
    showImageError('Download failed: ' + error.message);
  }
}

async function handleCopyPrompt() {
  if (!lastImagePrompt) {
    showImageError('No prompt to copy. Generate an image first!');
    return;
  }

  try {
    await navigator.clipboard.writeText(lastImagePrompt);
    const btn = document.getElementById('copyPromptBtn');
    btn.textContent = '✅ Copied!';
    setTimeout(() => { btn.textContent = '📋 Copy Prompt'; }, 2000);
  } catch (error) {
    showImageError('Copy failed');
  }
}

function setImageLoadingState(isLoading) {
  const btn     = document.getElementById('generateImageBtn');
  const spinner = document.getElementById('imageLoading');

  btn.disabled     = isLoading;
  btn.textContent  = isLoading ? 'Generating...' : '✨ Generate Image';
  spinner.style.display = isLoading ? 'block' : 'none';
}

function showImageError(message) {
  const errorBox  = document.getElementById('imageError');
  const errorText = document.getElementById('imageErrorText');
  errorText.textContent  = '❌ ' + message;
  errorBox.style.display = 'block';
}

function hideImageError() {
  document.getElementById('imageError').style.display = 'none';
}

// ═══════════════════════════════════════════
//   PROFILE ANALYZER HANDLERS
// ═══════════════════════════════════════════

let lastAnalysisData = null;

async function handleAnalyzeProfile() {
  const platform   = document.getElementById('analyzePlatform').value;
  const profileUrl = document.getElementById('analyzeProfileUrl').value.trim();
  const bio        = document.getElementById('analyzeBio').value.trim();
  const niche      = document.getElementById('analyzeNiche').value.trim();
  const goal       = document.getElementById('analyzeGoal').value;

  // Platform-specific extra data
  let extraData = '';

  if (platform === 'linkedin') {
    const connections = document.getElementById('linkedinConnections')?.value;
    const headline    = document.getElementById('linkedinHeadline')?.value;
    if (connections) extraData += `Connections: ${connections}. `;
    if (headline)    extraData += `Current headline: "${headline}". `;
  } else if (platform === 'twitter') {
    const followers  = document.getElementById('twitterFollowers')?.value;
    const frequency  = document.getElementById('twitterFrequency')?.value;
    if (followers)  extraData += `Followers: ${followers}. `;
    if (frequency)  extraData += `Posting frequency: ${frequency}. `;
  } else if (platform === 'facebook') {
    const followers = document.getElementById('facebookFollowers')?.value;
    const freq      = document.getElementById('facebookPostFreq')?.value;
    if (followers) extraData += `Followers: ${followers}. `;
    if (freq)      extraData += `Posting frequency: ${freq}. `;
  }

  // Combine bio with extra data
  const fullBio = [bio, extraData].filter(Boolean).join(' ');

  if (!fullBio && !profileUrl) {
    showToast('Add your bio or profile details for analysis!', 'error');
    return;
  }

  // Show loading
  setAnalyzerLoadingState(true);
  document.getElementById('analysisResults').style.display = 'none';

  try {
    const backendUrl = await getBackendUrl();
    const settings   = await getSettings();

    animateAnalysisSteps();

    const rawAnalysis = await analyzeProfile({
      platform,
      profileUrl,
      bio: fullBio,
      niche,
      goal,
      backendUrl,
      groqApiKey: settings.groqApiKey
    });

    const parsed = parseAnalysis(rawAnalysis);
    lastAnalysisData = { parsed, raw: rawAnalysis, platform };

    displayAnalysisResults(parsed);

  } catch (error) {
    console.error('Analysis error:', error);
    showToast('Analysis failed: ' + error.message, 'error');
  } finally {
    setAnalyzerLoadingState(false);
  }
}

// ═══════════════════════════════════════════
//   DISPLAY ANALYSIS RESULTS
// ═══════════════════════════════════════════
function displayAnalysisResults(analysis) {
  const resultsDiv = document.getElementById('analysisResults');

  // ── Score ──
  const scoreEl   = document.getElementById('profileScore');
  const barFill   = document.getElementById('scoreBarFill');
  const verdict   = document.getElementById('scoreVerdict');

  scoreEl.textContent = analysis.score;
  verdict.textContent = analysis.verdict;

  // Animate score bar
  setTimeout(() => {
    barFill.style.width = `${analysis.score}%`;
  }, 100);

  // Color score based on value
  if (analysis.score >= 80) {
    scoreEl.style.color = '#00d4aa';
  } else if (analysis.score >= 60) {
    scoreEl.style.color = '#6c63ff';
  } else {
    scoreEl.style.color = '#ff6b6b';
  }

  // ── Audience ──
  const audienceEl = document.getElementById('audienceResult');
  audienceEl.textContent = analysis.audience ||
    'Analysis complete. Check your strategy below.';

  // ── Content Pillars ──
  const pillarsEl = document.getElementById('pillarsResult');
  if (analysis.pillars && analysis.pillars.length > 0) {
    pillarsEl.innerHTML = analysis.pillars.map((pillar, i) => `
      <div class="pillar-item">
        <div class="pillar-number">${i + 1}</div>
        <span>${pillar}</span>
      </div>
    `).join('');
  } else {
    pillarsEl.innerHTML = '<div class="pillar-item">See strategy section below</div>';
  }

  // ── Weaknesses ──
  document.getElementById('weaknessResult').textContent =
    analysis.weaknesses || 'Keep posting consistently to improve.';

  // ── Quick Wins ──
  document.getElementById('quickWinsResult').textContent =
    analysis.quickWins || 'Start posting 3x per week immediately.';

  // ── Best Times ──
  const timesEl = document.getElementById('timesResult');
  if (analysis.bestTimes && analysis.bestTimes.length > 0) {
    timesEl.innerHTML = analysis.bestTimes.map(t => `
      <div class="time-card">
        <div class="time-value">${t.time}</div>
        <div class="time-label">${t.label}</div>
      </div>
    `).join('');
  }

  // ── Strategy ──
  document.getElementById('strategyResult').textContent =
    analysis.strategy || 'Focus on consistent, value-driven content.';

  // Show results with animation
  resultsDiv.style.display = 'block';
  resultsDiv.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ═══════════════════════════════════════════
//   ANIMATE LOADING STEPS
// ═══════════════════════════════════════════
function animateAnalysisSteps() {
  const steps   = ['step1', 'step2', 'step3', 'step4'];
  let current   = 0;

  // Reset all steps
  steps.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('active', 'done');
    }
  });

  const interval = setInterval(() => {
    if (current > 0) {
      const prevEl = document.getElementById(steps[current - 1]);
      if (prevEl) prevEl.classList.replace('active', 'done');
    }

    if (current < steps.length) {
      const currEl = document.getElementById(steps[current]);
      if (currEl) currEl.classList.add('active');
      current++;
    } else {
      clearInterval(interval);
    }
  }, 1200);
}

// ═══════════════════════════════════════════
//   APPLY STRATEGY TO AUTO MODE
// ═══════════════════════════════════════════
async function handleApplyStrategy() {
  if (!lastAnalysisData) {
    showToast('Run an analysis first!', 'error');
    return;
  }

  try {
    const { parsed, platform } = lastAnalysisData;

    // Save analysis to Chrome storage
    await chrome.storage.local.set({
      profileAnalysis: {
        platform,
        score:    parsed.score,
        pillars:  parsed.pillars,
        strategy: parsed.strategy,
        times:    parsed.bestTimes,
        savedAt:  new Date().toISOString()
      }
    });

    // Enable auto mode
    document.getElementById('autoModeToggle').checked = true;
    await chrome.storage.local.set({ autoMode: true });

    chrome.runtime.sendMessage({
      type:    'AUTO_MODE_CHANGED',
      enabled: true
    });

    showToast(
      '✅ Strategy applied! Auto Mode enabled with your content pillars.',
      'success'
    );

    // Switch to dashboard
    setTimeout(() => {
      document.querySelectorAll('.tab-btn')
        .forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content')
        .forEach(c => c.classList.remove('active'));
      document.querySelector('[data-tab="dashboard"]')
        .classList.add('active');
      document.getElementById('tab-dashboard')
        .classList.add('active');
    }, 1500);

  } catch (error) {
    showToast('Failed to apply strategy: ' + error.message, 'error');
  }
}

// ═══════════════════════════════════════════
//   COPY STRATEGY
// ═══════════════════════════════════════════
async function handleCopyStrategy() {
  if (!lastAnalysisData) {
    showToast('Run an analysis first!', 'error');
    return;
  }

  const { parsed } = lastAnalysisData;

  const text = `
AutoSocial AI — Profile Analysis
================================
Profile Score: ${parsed.score}/100
Verdict: ${parsed.verdict}

AUDIENCE:
${parsed.audience}

CONTENT PILLARS:
${parsed.pillars.map((p, i) => `${i + 1}. ${p}`).join('\n')}

WEAKNESSES:
${parsed.weaknesses}

QUICK WINS:
${parsed.quickWins}

STRATEGY:
${parsed.strategy}

Generated by AutoSocial AI — Zentic Studio
  `.trim();

  try {
    await navigator.clipboard.writeText(text);
    const btn = document.getElementById('copyStrategyBtn');
    btn.textContent = '✅ Copied!';
    setTimeout(() => { btn.textContent = '📋 Copy Strategy'; }, 2000);
  } catch (error) {
    showToast('Copy failed', 'error');
  }
}

// ═══════════════════════════════════════════
//   ANALYZER LOADING STATE
// ═══════════════════════════════════════════
function setAnalyzerLoadingState(isLoading) {
  const btn     = document.getElementById('analyzeBtn');
  const loading = document.getElementById('analyzeLoading');

  btn.disabled        = isLoading;
  btn.textContent     = isLoading ? '🔍 Analyzing...' : '🔍 Analyze My Profile';
  loading.style.display = isLoading ? 'block' : 'none';
}

// ═══════════════════════════════════════════
//   HASHTAG OPTIMIZER HANDLERS
// ═══════════════════════════════════════════

let selectedHashtags  = new Set();
let lastHashtagResult = null;

async function handleOptimizeHashtags() {
  const postContent = document.getElementById('hashtagPostContent')
    .value.trim();
  const platform    = document.getElementById('hashtagPlatform').value;
  const niche       = document.getElementById('hashtagNiche').value.trim();
  const brand       = document.getElementById('hashtagBrand').value.trim();

  // Validation
  if (!postContent) {
    showToast('Please paste your post content first!', 'error');
    return;
  }

  if (postContent.length < 20) {
    showToast('Post content is too short for analysis!', 'error');
    return;
  }

  // Reset selections
  selectedHashtags.clear();

  // Show loading
  setHashtagLoadingState(true);
  document.getElementById('hashtagResults').style.display = 'none';

  try {
    const backendUrl = await getBackendUrl();
    const settings   = await getSettings();

    const rawHashtags = await optimizeHashtags({
      postContent,
      platform,
      niche:   niche || settings.userNiche || 'Technology',
      brand:   brand || settings.userName  || '',
      backendUrl,
      groqApiKey: settings.groqApiKey
    });

    // Parse results
    const parsed      = parseHashtags(rawHashtags, platform);
    lastHashtagResult = { parsed, platform, postContent };

    // Display results
    displayHashtagResults(parsed, platform);

  } catch (error) {
    console.error('Hashtag error:', error);
    showToast('Optimization failed: ' + error.message, 'error');
  } finally {
    setHashtagLoadingState(false);
  }
}

// ═══════════════════════════════════════════
//   DISPLAY HASHTAG RESULTS
// ═══════════════════════════════════════════
function displayHashtagResults(parsed, platform) {
  const resultsDiv = document.getElementById('hashtagResults');
  const rules      = getPlatformRules(platform);

  // ── Stats Bar ──
  document.getElementById('totalHashtagCount').textContent =
    parsed.all.length;
  document.getElementById('estimatedReach').textContent    =
    parsed.estimatedReach;
  document.getElementById('hashtagScore').textContent      =
    parsed.score;

  // ── Render chip groups ──
  renderHashtagChips('trendingChips', parsed.trending,
    'trendingCount', 'trending');
  renderHashtagChips('nicheChips',    parsed.niche,
    'nicheCount',    'niche');
  renderHashtagChips('brandedChips',  parsed.branded,
    'brandedCount',  'branded');

  // ── Platform recommendation ──
  document.getElementById('platformRecommendation').textContent =
    `💡 ${rules.rule} Place at: ${rules.placement}`;

  // ── Auto select all by default ──
  parsed.all.forEach(h => selectedHashtags.add(h.tag));
  updateSelectedPreview();

  // ── Show results ──
  resultsDiv.style.display = 'block';
  resultsDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ═══════════════════════════════════════════
//   RENDER HASHTAG CHIPS
// ═══════════════════════════════════════════
function renderHashtagChips(containerId, hashtags, countId, type) {
  const container = document.getElementById(containerId);
  const countEl   = document.getElementById(countId);

  countEl.textContent = hashtags.length;

  if (hashtags.length === 0) {
    container.innerHTML =
      '<span style="font-size:11px;color:#444466;">None generated</span>';
    return;
  }

  container.innerHTML = hashtags.map(h => `
    <div
      class="hashtag-chip ${type} selected"
      data-tag="${h.tag}"
      data-type="${type}"
      onclick="toggleHashtag(this, '${h.tag}')"
    >
      ${h.tag}
      <span class="chip-reach">${h.reach}</span>
    </div>
  `).join('');
}

// ═══════════════════════════════════════════
//   TOGGLE HASHTAG SELECTION
// ═══════════════════════════════════════════
window.toggleHashtag = function(chipEl, tag) {
  if (selectedHashtags.has(tag)) {
    selectedHashtags.delete(tag);
    chipEl.classList.remove('selected');
  } else {
    selectedHashtags.add(tag);
    chipEl.classList.add('selected');
  }
  updateSelectedPreview();
};

// ═══════════════════════════════════════════
//   UPDATE SELECTED PREVIEW
// ═══════════════════════════════════════════
function updateSelectedPreview() {
  const preview  = document.getElementById('selectedHashtagsPreview');
  const countEl  = document.getElementById('selectedCount');
  const selected = Array.from(selectedHashtags);

  countEl.textContent = `(${selected.length} selected)`;

  if (selected.length === 0) {
    preview.textContent = 'Click hashtags above to select them';
    preview.style.color = '#444466';
    return;
  }

  preview.textContent = selected.join(' ');
  preview.style.color = '#6c63ff';
}

// ═══════════════════════════════════════════
//   SELECT ALL HASHTAGS
// ═══════════════════════════════════════════
function handleSelectAllHashtags() {
  if (!lastHashtagResult) return;

  const allSelected = selectedHashtags.size ===
    lastHashtagResult.parsed.all.length;

  if (allSelected) {
    // Deselect all
    selectedHashtags.clear();
    document.querySelectorAll('.hashtag-chip')
      .forEach(c => c.classList.remove('selected'));
    document.getElementById('selectAllHashtagsBtn')
      .textContent = '✅ Select All';
  } else {
    // Select all
    lastHashtagResult.parsed.all.forEach(h => {
      selectedHashtags.add(h.tag);
    });
    document.querySelectorAll('.hashtag-chip')
      .forEach(c => c.classList.add('selected'));
    document.getElementById('selectAllHashtagsBtn')
      .textContent = '☐ Deselect All';
  }

  updateSelectedPreview();
}

// ═══════════════════════════════════════════
//   COPY HASHTAGS
// ═══════════════════════════════════════════
async function handleCopyHashtags() {
  if (selectedHashtags.size === 0) {
    showToast('No hashtags selected!', 'error');
    return;
  }

  const text = Array.from(selectedHashtags).join(' ');

  try {
    await navigator.clipboard.writeText(text);
    const btn = document.getElementById('copyHashtagsBtn');
    btn.textContent = '✅ Copied!';
    showToast(`${selectedHashtags.size} hashtags copied!`, 'success');
    setTimeout(() => {
      btn.textContent = '📋 Copy Selected';
    }, 2000);
  } catch (error) {
    showToast('Copy failed', 'error');
  }
}

// ═══════════════════════════════════════════
//   ADD HASHTAGS TO POST (switches to generator)
// ═══════════════════════════════════════════
function handleAddHashtagsToPost() {
  if (selectedHashtags.size === 0) {
    showToast('No hashtags selected!', 'error');
    return;
  }

  const hashtagText = '\n\n' + Array.from(selectedHashtags).join(' ');

  // Check if there's content in generator output
  const outputText = document.getElementById('outputText');
  if (outputText && outputText.textContent) {
    outputText.textContent += hashtagText;
    showToast('Hashtags added to your generated post!', 'success');

    // Switch to generator tab
    document.querySelectorAll('.tab-btn')
      .forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content')
      .forEach(c => c.classList.remove('active'));
    document.querySelector('[data-tab="generator"]')
      .classList.add('active');
    document.getElementById('tab-generator')
      .classList.add('active');
    return;
  }

  // Otherwise add to scheduler content
  const scheduleContent = document.getElementById('scheduleContent');
  if (scheduleContent && scheduleContent.value) {
    scheduleContent.value += hashtagText;
    showToast('Hashtags added to scheduled post!', 'success');

    document.querySelectorAll('.tab-btn')
      .forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content')
      .forEach(c => c.classList.remove('active'));
    document.querySelector('[data-tab="scheduler"]')
      .classList.add('active');
    document.getElementById('tab-scheduler')
      .classList.add('active');
    return;
  }

  // Fallback: copy to clipboard
  handleCopyHashtags();
  showToast('Copied! Paste into your post manually.', 'success');
}

// ═══════════════════════════════════════════
//   HASHTAG LOADING STATE
// ═══════════════════════════════════════════
function setHashtagLoadingState(isLoading) {
  const btn     = document.getElementById('optimizeHashtagsBtn');
  const loading = document.getElementById('hashtagLoading');

  btn.disabled        = isLoading;
  btn.textContent     = isLoading ? 'Analyzing...' : '# Find Best Hashtags';
  loading.style.display = isLoading ? 'block' : 'none';
}

// ═══════════════════════════════════════════
//   AUTO MODE DASHBOARD HANDLERS
// ═══════════════════════════════════════════

// ── TOGGLE AUTO MODE ──
async function handleAutoDashToggle(event) {
  const isEnabled = event.target.checked;

  await chrome.storage.local.set({ autoMode: isEnabled });

  // Sync with main dashboard toggle
  const mainToggle = document.getElementById('autoModeToggle');
  if (mainToggle) mainToggle.checked = isEnabled;

  // Notify background
  chrome.runtime.sendMessage({
    type:    'AUTO_MODE_CHANGED',
    enabled: isEnabled
  });

  updateAutoHeroCard(isEnabled);

  addActivityLog(
    isEnabled ? 'Auto Mode activated' : 'Auto Mode deactivated',
    isEnabled ? 'success' : 'info'
  );

  showToast(
    isEnabled ? '🚀 Auto Mode is now ACTIVE!' : 'Auto Mode deactivated',
    isEnabled ? 'success' : 'error'
  );
}

// ── UPDATE HERO CARD ──
function updateAutoHeroCard(isActive) {
  const dot        = document.getElementById('autoStatusDot');
  const text       = document.getElementById('autoStatusText');
  const nextPost   = document.getElementById('autoNextPost');
  const heroCard   = document.getElementById('autoHeroCard');

  if (!dot) return;

  if (isActive) {
    dot.classList.add('active');
    text.classList.add('active');
    text.textContent   = 'ACTIVE';
    heroCard.style.borderColor = 'rgba(0, 212, 170, 0.4)';

    // Show next post time
    const nextTime = getNextBestTime();
    nextPost.textContent = `Next post: ${nextTime}`;
    nextPost.classList.add('active');

  } else {
    dot.classList.remove('active');
    text.classList.remove('active');
    text.textContent   = 'INACTIVE';
    nextPost.textContent = 'Toggle ON to start auto posting';
    nextPost.classList.remove('active');
    heroCard.style.borderColor = 'rgba(108, 99, 255, 0.3)';

    document.getElementById('autoProgressFill').style.width = '0%';
    document.getElementById('autoProgressLabel').textContent =
      'Set up Auto Mode to start';
  }
}

// ── GET NEXT BEST TIME ──
function getNextBestTime() {
  const bestHours = [8, 12, 17, 19];
  const now       = new Date();
  const nowHour   = now.getHours();

  for (const hour of bestHours) {
    if (hour > nowHour) {
      const time = new Date();
      time.setHours(hour, 0, 0, 0);
      return time.toLocaleTimeString([], {
        hour:   '2-digit',
        minute: '2-digit'
      });
    }
  }

  // All times passed → tomorrow 8 AM
  return 'Tomorrow 8:00 AM';
}

// ── COUNTDOWN TIMER ──
function startCountdownTimer() {
  setInterval(async () => {
    const result = await chrome.storage.local.get(['autoMode']);
    if (!result.autoMode) return;

    const bestHours    = [8, 12, 17, 19];
    const now          = new Date();
    const nowMinutes   = now.getHours() * 60 + now.getMinutes();

    let nextMinutes = null;
    for (const hour of bestHours) {
      const hm = hour * 60;
      if (hm > nowMinutes) {
        nextMinutes = hm;
        break;
      }
    }

    if (!nextMinutes) nextMinutes = bestHours[0] * 60 + 1440;

    const remaining    = nextMinutes - nowMinutes;
    const hours        = Math.floor(remaining / 60);
    const mins         = remaining % 60;

    const totalDay     = 1440;
    const progress     = Math.min(100,
      ((totalDay - remaining) / totalDay) * 100
    );

    const fillEl = document.getElementById('autoProgressFill');
    const lblEl  = document.getElementById('autoProgressLabel');

    if (fillEl) fillEl.style.width = `${progress}%`;
    if (lblEl) {
      lblEl.textContent = hours > 0
        ? `Next post in ${hours}h ${mins}m`
        : `Next post in ${mins} minutes`;
    }

  }, 30000); // Update every 30 seconds
}

// ── SAVE AUTO CONFIG ──
async function handleSaveAutoConfig() {
  const config = {
    autoPostsPerDay:  document.getElementById('autoPostsPerDay').value,
    autoContentMix:   document.getElementById('autoContentMix').value,
    autoApprovalMode: document.getElementById('autoApprovalMode').value,
    autoTopicFocus:   document.getElementById('autoTopicFocus').value.trim(),
    autoPlatforms: {
      linkedin: document.getElementById('autoLinkedin').checked,
      twitter:  document.getElementById('autoTwitter').checked,
      facebook: document.getElementById('autoFacebook').checked
    }
  };

  await chrome.storage.local.set({ autoConfig: config });

  // Send config to background
  chrome.runtime.sendMessage({
    type:   'AUTO_CONFIG_UPDATED',
    config: config
  });

  addActivityLog('Auto Mode configuration saved', 'success');
  showToast('Configuration saved!', 'success');
}

// ── LOAD AUTO CONFIG ──
async function loadAutoModeConfig() {
  const result = await chrome.storage.local.get(['autoConfig']);
  const config = result.autoConfig;
  if (!config) return;

  if (config.autoPostsPerDay)
    document.getElementById('autoPostsPerDay').value =
      config.autoPostsPerDay;

  if (config.autoContentMix)
    document.getElementById('autoContentMix').value =
      config.autoContentMix;

  if (config.autoApprovalMode)
    document.getElementById('autoApprovalMode').value =
      config.autoApprovalMode;

  if (config.autoTopicFocus)
    document.getElementById('autoTopicFocus').value =
      config.autoTopicFocus;

  if (config.autoPlatforms) {
    document.getElementById('autoLinkedin').checked =
      config.autoPlatforms.linkedin !== false;
    document.getElementById('autoTwitter').checked =
      config.autoPlatforms.twitter  !== false;
    document.getElementById('autoFacebook').checked =
      config.autoPlatforms.facebook !== false;
  }
}

// ── RUN AUTO NOW ──
async function handleRunAutoNow() {
  const btn = document.getElementById('runAutoNowBtn');
  btn.disabled    = true;
  btn.textContent = '⏳ Generating...';

  try {
    const backendUrl = await getBackendUrl();
    const settings   = await getSettings();
    const configRes  = await chrome.storage.local.get(['autoConfig']);
    const config     = configRes.autoConfig || {};

    // Get active platforms
    const platforms = [];
    if (config.autoPlatforms?.linkedin !== false &&
        settings.linkedinUrl)   platforms.push('linkedin');
    if (config.autoPlatforms?.twitter  !== false &&
        settings.twitterHandle) platforms.push('twitter');
    if (config.autoPlatforms?.facebook !== false &&
        settings.facebookUrl)   platforms.push('facebook');

    if (platforms.length === 0) {
      showToast(
        'No platforms configured! Go to Settings first.',
        'error'
      );
      return;
    }

    if (!settings.groqApiKey) {
      showToast('Add your Groq API key in Settings!', 'error');
      return;
    }

    addActivityLog(
      `Generating posts for ${platforms.join(', ')}...`,
      'info'
    );

    // Generate for each platform
    const generated = [];

    for (const platform of platforms) {
      try {
        const topic = config.autoTopicFocus ||
          getAutoTopic(config.autoContentMix);

        const response = await fetch(`${backendUrl}/generate`, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic,
            platform,
            contentType: getContentType(config.autoContentMix),
            userName:    settings.userName  || 'Professional',
            userNiche:   settings.userNiche || 'Technology',
            groqApiKey:  settings.groqApiKey
          })
        });

        const data = await response.json();

        if (data.success) {
          // Schedule at best time
          const bestTime = getNextPlatformTime(platform);

          // Save to Chrome storage queue
          const queueResult = await chrome.storage.local.get([
            'scheduledPosts'
          ]);
          const posts = queueResult.scheduledPosts || [];

          const newPost = {
            id:            Date.now().toString() + platform,
            content:       data.post,
            platform,
            scheduledTime: bestTime.toISOString(),
            status:        'pending',
            autoGenerated: true,
            createdAt:     new Date().toISOString()
          };

          posts.push(newPost);
          await chrome.storage.local.set({ scheduledPosts: posts });

          generated.push(newPost);

          addActivityLog(
            `✅ ${platform} post queued for ${bestTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
            'success'
          );

          await incrementStat('generated');
          await incrementStat('scheduled');
        }

      } catch (platformError) {
        addActivityLog(
          `❌ Failed: ${platform} — ${platformError.message}`,
          'error'
        );
      }
    }

    // Update queue display
    loadAutoQueue();
    updateWeeklyStats();

    if (generated.length > 0) {
      showToast(
        `🚀 ${generated.length} posts queued successfully!`,
        'success'
      );
    }

  } catch (error) {
    showToast('Auto run failed: ' + error.message, 'error');
    addActivityLog('Auto run failed: ' + error.message, 'error');
  } finally {
    btn.disabled    = false;
    btn.textContent = '▶️ Generate & Queue Posts Now';
  }
}

// ── GET AUTO TOPIC ──
function getAutoTopic(contentMix) {
  const topics = {
    balanced: [
      'A key insight from my recent work',
      'Something I learned this week',
      'A trend I am watching closely',
      'A tool that changed my workflow',
      'My thoughts on the future of tech'
    ],
    educational: [
      'How to get started with AI development',
      'A concept every developer should know',
      'Step by step guide to better code',
      'Understanding the basics of machine learning',
      'Tips for better software architecture'
    ],
    storytelling: [
      'A challenge I overcame recently',
      'The moment everything clicked for me',
      'My biggest mistake and what I learned',
      'How I started my journey in tech',
      'A project that changed my perspective'
    ],
    trending: [
      'My take on the latest AI developments',
      'How new tech is changing our industry',
      'What the latest trends mean for developers',
      'Breaking down a recent tech announcement',
      'The future of AI tools for developers'
    ]
  };

  const list    = topics[contentMix] || topics.balanced;
  const dayIdx  = new Date().getDay();
  return list[dayIdx % list.length];
}

// ── GET CONTENT TYPE ──
function getContentType(contentMix) {
  const typeMap = {
    balanced:    'journey_update',
    educational: 'educational',
    storytelling:'storytelling',
    trending:    'industry_trend'
  };
  return typeMap[contentMix] || 'skill_sharing';
}

// ── GET NEXT PLATFORM TIME ──
function getNextPlatformTime(platform) {
  const platformTimes = {
    linkedin: [8,  12, 17],
    twitter:  [8,  12, 19],
    facebook: [9,  13, 20]
  };

  const hours = platformTimes[platform] || [9, 13, 18];
  const now   = new Date();

  for (const hour of hours) {
    const candidate = new Date();
    candidate.setHours(hour, 0, 0, 0);
    if (candidate > now) return candidate;
  }

  // Tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(hours[0], 0, 0, 0);
  return tomorrow;
}

// ── LOAD AUTO QUEUE ──
async function loadAutoQueue() {
  const listEl = document.getElementById('autoQueueList');
  if (!listEl) return;

  const result = await chrome.storage.local.get(['scheduledPosts']);
  const posts  = (result.scheduledPosts || [])
    .filter(p => p.autoGenerated)
    .slice(-10)
    .reverse();

  if (posts.length === 0) {
    listEl.innerHTML =
      '<div class="empty-state">No auto-generated posts yet</div>';
    return;
  }

  const statusIcon = {
    pending: '⏳',
    sent:    '✅',
    failed:  '❌'
  };

  listEl.innerHTML = posts.map(post => `
    <div class="queue-item ${post.status}">
      <span class="queue-status-icon">
        ${statusIcon[post.status] || '⏳'}
      </span>
      <div class="queue-item-info">
        <div class="queue-item-platform">
          ${getPlatformEmoji(post.platform)} ${post.platform}
        </div>
        <div class="queue-item-preview">
          ${post.content.substring(0, 55)}...
        </div>
      </div>
      <div class="queue-item-time">
        ${new Date(post.scheduledTime).toLocaleTimeString([],
          { hour: '2-digit', minute: '2-digit' })}
      </div>
    </div>
  `).join('');
}

// ── UPDATE WEEKLY STATS ──
async function updateWeeklyStats() {
  const result = await chrome.storage.local.get(['stats']);
  const stats  = result.stats || {};

  const el = (id, val) => {
    const e = document.getElementById(id);
    if (e) e.textContent = val || 0;
  };

  el('weeklyPosts',      stats.posts);
  el('weeklyImages',     stats.generated);
  el('weeklyScheduled',  stats.scheduled);
  el('weeklyGenerated',  stats.generated);
}

// ── ACTIVITY LOG ──
async function addActivityLog(message, type = 'info') {
  const result = await chrome.storage.local.get(['activityLog']);
  const log    = result.activityLog || [];

  log.unshift({
    message,
    type,
    time: new Date().toLocaleTimeString([], {
      hour:   '2-digit',
      minute: '2-digit'
    })
  });

  // Keep last 20 entries
  const trimmed = log.slice(0, 20);
  await chrome.storage.local.set({ activityLog: trimmed });

  renderActivityLog(trimmed);
}

async function loadActivityLog() {
  const result = await chrome.storage.local.get(['activityLog']);
  renderActivityLog(result.activityLog || []);
  loadAutoQueue();
}

function renderActivityLog(log) {
  const logEl = document.getElementById('activityLog');
  if (!logEl) return;

  if (log.length === 0) {
    logEl.innerHTML = '<div class="empty-state">No activity yet</div>';
    return;
  }

  logEl.innerHTML = log.map(entry => `
    <div class="activity-item ${entry.type}">
      <span class="activity-time">${entry.time}</span>
      <span>${entry.message}</span>
    </div>
  `).join('');
}