// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — CONTENT SCRIPT v2.0
//   Zentic Studio
//   Full Auto-Click Posting Support
// ═══════════════════════════════════════════

const PLATFORM = detectPlatform();
console.log(`AutoSocial AI content script loaded on: ${PLATFORM}`);

// ── AUTO POST FLAG ──
// Checks if background sent a post to publish
let autoPostData = null;

// ═══════════════════════════════════════════
//   PLATFORM DETECTION
// ═══════════════════════════════════════════
function detectPlatform() {
  const hostname = window.location.hostname;
  if (hostname.includes('linkedin.com'))  return 'linkedin';
  if (hostname.includes('twitter.com'))   return 'twitter';
  if (hostname.includes('x.com'))         return 'twitter';
  if (hostname.includes('facebook.com'))  return 'facebook';
  return 'unknown';
}

// ═══════════════════════════════════════════
//   PLATFORM SELECTORS
// ═══════════════════════════════════════════
const SELECTORS = {
  linkedin: {
    startPostBtn: '[class*="share-box-feed-entry__trigger"]',
    startPostAlt: 'button[class*="artdeco-button"][class*="share"]',
    postTextArea: '.ql-editor',
    postTextAlt:  '[contenteditable="true"][data-placeholder]',
    submitBtn:    'button.share-actions__primary-action',
    submitAlt:    'button[class*="share-actions__primary"]'
  },
  twitter: {
    startPostBtn:  '[data-testid="SideNav_NewTweet_Button"]',
    startPostAlt:  'a[href="/compose/tweet"]',
    postTextArea:  '[data-testid="tweetTextarea_0"]',
    postTextAlt:   '[contenteditable="true"][data-text="true"]',
    submitBtn:     '[data-testid="tweetButtonInline"]',
    submitAlt:     '[data-testid="tweetButton"]'
  },
  facebook: {
    startPostBtn:  '[aria-label="Create a post"]',
    startPostAlt:  '[data-pagelet="FeedComposer"]',
    postTextArea:  '[contenteditable="true"][role="textbox"]',
    postTextAlt:   '.notranslate._5rpu',
    submitBtn:     '[aria-label="Post"]',
    submitAlt:     'div[aria-label="Post"][role="button"]'
  }
};

// ═══════════════════════════════════════════
//   MESSAGE LISTENER
// ═══════════════════════════════════════════
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Content script received:', message.type);

  switch (message.type) {

    case 'AUTO_POST':
      // Full automatic posting — no human needed!
      handleAutoPost(message.content, message.platform)
        .then(result => sendResponse(result))
        .catch(err  => sendResponse({
          success: false,
          error:   err.message
        }));
      return true;

    case 'AUTO_FILL_POST':
      // Fill only — human clicks post
      handleAutoFillPost(message.content)
        .then(result => sendResponse(result))
        .catch(err  => sendResponse({
          success: false,
          error:   err.message
        }));
      return true;

    case 'GET_PAGE_INFO':
      sendResponse(getPageInfo());
      break;

    case 'GET_PLATFORM':
      sendResponse({ platform: PLATFORM });
      break;

    case 'PING':
      sendResponse({ alive: true, platform: PLATFORM });
      break;

    default:
      sendResponse({ success: false, error: 'Unknown message' });
  }
});

// ═══════════════════════════════════════════
//   FULL AUTO POST
//   Opens composer → Types content → Clicks Post
// ═══════════════════════════════════════════
async function handleAutoPost(content, platform) {
  if (PLATFORM === 'unknown') {
    return { success: false, error: 'Not on supported platform' };
  }

  console.log(`AutoSocial AI: Starting auto-post on ${PLATFORM}...`);

  try {
    const selectors = SELECTORS[PLATFORM];

    // STEP 1: Open post composer
    showAutoPostIndicator('Opening composer...');
    const opened = await openPostComposer(selectors);

    if (!opened) {
      return {
        success: false,
        error: 'Could not open post composer'
      };
    }

    // STEP 2: Wait for composer to fully load
    await sleep(2000);

    // STEP 3: Fill content
    showAutoPostIndicator('Typing post...');
    const filled = await fillPostContent(content, selectors);

    if (!filled) {
      return {
        success: false,
        error: 'Could not fill post content'
      };
    }

    // STEP 4: Wait before clicking post
    await sleep(1500);

    // STEP 5: Click the Post/Tweet button
    showAutoPostIndicator('Publishing...');
    const posted = await clickPostButton(selectors);

    if (!posted) {
      return {
        success: false,
        error:   'Could not click post button. Post is ready — click manually!'
      };
    }

    // STEP 6: Wait for post to submit
    await sleep(2000);

    showAutoPostIndicator('✅ Posted!');

    console.log(`AutoSocial AI: Successfully posted on ${PLATFORM}!`);

    return {
      success:  true,
      platform: PLATFORM,
      message:  `Successfully auto-posted on ${PLATFORM}!`
    };

  } catch (error) {
    console.error('Auto post error:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
//   AUTO FILL ONLY (no auto-click)
// ═══════════════════════════════════════════
async function handleAutoFillPost(content) {
  if (PLATFORM === 'unknown') {
    return { success: false, error: 'Not on a supported platform' };
  }

  try {
    const selectors = SELECTORS[PLATFORM];
    const opened    = await openPostComposer(selectors);
    if (!opened) {
      return { success: false, error: 'Could not open post composer' };
    }

    await sleep(1500);
    const filled = await fillPostContent(content, selectors);

    return {
      success:  filled,
      platform: PLATFORM,
      message:  filled
        ? `Content filled on ${PLATFORM} — click Post!`
        : 'Could not find text area'
    };

  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════
//   OPEN POST COMPOSER
// ═══════════════════════════════════════════
async function openPostComposer(selectors) {
  // FIRST: Close any open modals/dialogs (like media editor)
  const closeBtns = document.querySelectorAll(
    'button[aria-label="Dismiss"], button[aria-label="Close"], ' +
    '[data-test-modal-close-btn], button.artdeco-modal__dismiss'
  );
  for (const btn of closeBtns) {
    if (isVisible(btn)) {
      console.log('Closing open dialog first...');
      btn.click();
      await sleep(800);
      break;
    }
  }

  // Check if CORRECT composer (text editor) already open
  const existing = document.querySelector('.ql-editor')
                || document.querySelector(selectors.postTextAlt);
  if (existing && isVisible(existing)) {
    console.log('Text composer already open ✅');
    return true;
  }

  // Find and click the START POST button
  let btn = document.querySelector(selectors.startPostBtn)
          || document.querySelector(selectors.startPostAlt)
          || findStartPostButton();

  if (btn) {
    console.log('Clicking Start a Post button:', btn.className);
    btn.click();
    await sleep(1500);
    return true;
  }

  console.error('Could not find Start a Post button');
  return false;
}

// ═══════════════════════════════════════════
//   FIND START POST BUTTON (smart search)
// ═══════════════════════════════════════════
function findStartPostButton() {
  switch (PLATFORM) {
    case 'linkedin':
      // Close any open dialogs/modals first
      const closeBtn = document.querySelector(
        'button[aria-label="Dismiss"], button[aria-label="Close"]'
      );
      if (closeBtn && isVisible(closeBtn)) closeBtn.click();

      // Strategy 1: The main feed text box "Start a post"
      const feedBox = document.querySelector(
        '.share-box-feed-entry__trigger'
      );
      if (feedBox && isVisible(feedBox)) return feedBox;

      // Strategy 2: Look for the text placeholder button
      const placeholders = document.querySelectorAll(
        '[class*="share-box"] button, [class*="share-box-feed"] button'
      );
      for (const btn of placeholders) {
        if (isVisible(btn) && !btn.querySelector('img')) return btn;
      }

      // Strategy 3: Find by exact text
      const allBtns = document.querySelectorAll('button, [role="button"]');
      for (const btn of allBtns) {
        const text = btn.textContent.trim();
        if (
          (text === 'Start a post' || text.startsWith('Start a post')) &&
          isVisible(btn)
        ) return btn;
      }

      // Strategy 4: The input-like area at top of feed
      return document.querySelector(
        '[data-control-name="share.sharebox_trigger"]'
      );

    case 'twitter':
      return (
        document.querySelector('[data-testid="SideNav_NewTweet_Button"]') ||
        document.querySelector('[href="/compose/tweet"]')
      );

    case 'facebook':
      const fbBtns = document.querySelectorAll('[role="button"]');
      for (const btn of fbBtns) {
        const text = btn.textContent.trim();
        if (text.includes("What's on your mind") && isVisible(btn))
          return btn;
      }
      return document.querySelector('[aria-label="Create a post"]');

    default:
      return null;
  }
}

// ═══════════════════════════════════════════
//   FILL POST CONTENT
// ═══════════════════════════════════════════
async function fillPostContent(content, selectors) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(600);

    let textArea = document.querySelector(selectors.postTextArea)
                || document.querySelector(selectors.postTextAlt)
                || findTextAreaByPlatform();

    if (textArea && isVisible(textArea)) {
      textArea.focus();
      await sleep(300);

      // Clear existing
      textArea.innerHTML = '';

      if (textArea.contentEditable === 'true') {
        // Method 1: execCommand for contenteditable
        document.execCommand('selectAll', false, null);
        document.execCommand('delete', false, null);
        document.execCommand('insertText', false, content);
      } else {
        // Method 2: Native value setter for React
        const nativeSet = Object.getOwnPropertyDescriptor(
          window.HTMLTextAreaElement.prototype, 'value'
        )?.set;

        if (nativeSet) {
          nativeSet.call(textArea, content);
        } else {
          textArea.value = content;
        }
      }

      // Fire events to trigger React/Vue state update
      const events = ['input', 'change', 'keydown', 'keyup', 'keypress'];
      events.forEach(eventType => {
        textArea.dispatchEvent(new Event(eventType, { bubbles: true }));
      });

      // Verify content was inserted
      await sleep(300);
      const inserted = textArea.textContent || textArea.value || '';
      if (inserted.length > 5) {
        console.log(`Content filled successfully (attempt ${attempt + 1})`);
        return true;
      }
    }
  }

  return false;
}

// ═══════════════════════════════════════════
//   CLICK POST BUTTON (The Magic Step!)
// ═══════════════════════════════════════════
async function clickPostButton(selectors) {
  for (let attempt = 0; attempt < 10; attempt++) {
    await sleep(800);

    // LinkedIn — try many strategies
    let postBtn = null;

    if (PLATFORM === 'linkedin') {
      // Strategy 1: Direct selectors
      postBtn = document.querySelector(selectors.submitBtn)
             || document.querySelector(selectors.submitAlt);

      // Strategy 2: Find by text "Post" in buttons
      if (!postBtn) {
        const allBtns = document.querySelectorAll('button');
        postBtn = Array.from(allBtns).find(btn => {
          const text = btn.textContent.trim();
          return (text === 'Post' || text === 'Share now') &&
            !btn.disabled &&
            isVisible(btn);
        });
      }

      // Strategy 3: Look inside share dialog
      if (!postBtn) {
        const dialog = document.querySelector(
          '[class*="share-modal"], [class*="share-box"],' +
          '[role="dialog"], .share-creation-state'
        );
        if (dialog) {
          const btns = dialog.querySelectorAll('button');
          postBtn = Array.from(btns).find(btn => {
            const text = btn.textContent.trim();
            return (text === 'Post' || text === 'Share now') &&
              !btn.disabled;
          });
        }
      }

      // Strategy 4: Any primary action button visible
      if (!postBtn) {
        postBtn = document.querySelector(
          'button.artdeco-button--primary[class*="share"]'
        );
      }

    } else if (PLATFORM === 'twitter') {
      postBtn = document.querySelector('[data-testid="tweetButtonInline"]')
             || document.querySelector('[data-testid="tweetButton"]');

    } else if (PLATFORM === 'facebook') {
      const allBtns = document.querySelectorAll('[role="button"]');
      postBtn = Array.from(allBtns).find(btn =>
        btn.textContent.trim() === 'Post' && isVisible(btn)
      );
    }

    if (postBtn && isVisible(postBtn) && !postBtn.disabled) {
      console.log(`✅ Post button found on attempt ${attempt + 1}:`,
        postBtn.className);

      // Scroll into view first
      postBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await sleep(400);

      // Click it
      postBtn.click();
      await sleep(500);

      // Backup: dispatch mouse events
      postBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      postBtn.dispatchEvent(new MouseEvent('mouseup',   { bubbles: true }));
      postBtn.dispatchEvent(new MouseEvent('click',     { bubbles: true }));

      return true;
    }

    console.log(`Attempt ${attempt + 1}: Post button not ready yet...`);
  }

  console.error('Could not find Post button after 10 attempts');
  return false;
}

// ═══════════════════════════════════════════
//   FIND POST BUTTON (smart search)
// ═══════════════════════════════════════════
function findPostButton() {
  switch (PLATFORM) {
    case 'linkedin':
      return (
        findByText('button', 'Post') ||
        document.querySelector('button.share-actions__primary-action') ||
        document.querySelector('[class*="primary-action"]')
      );
    case 'twitter':
      return (
        findByText('span', 'Tweet')?.closest('[role="button"]') ||
        findByText('span', 'Post')?.closest('[role="button"]') ||
        document.querySelector('[data-testid="tweetButton"]')
      );
    case 'facebook':
      return (
        findByText('span', 'Post')?.closest('[role="button"]') ||
        document.querySelector('[aria-label="Post"]')
      );
    default:
      return null;
  }
}

// ═══════════════════════════════════════════
//   PLATFORM TEXT AREA FINDER
// ═══════════════════════════════════════════
function findTextAreaByPlatform() {
  switch (PLATFORM) {
    case 'linkedin':
      return (
        document.querySelector('.ql-editor') ||
        document.querySelector('[contenteditable="true"]')
      );
    case 'twitter':
      return (
        document.querySelector('[data-testid="tweetTextarea_0"]') ||
        document.querySelector('[contenteditable="true"]')
      );
    case 'facebook':
      return (
        document.querySelector('[contenteditable="true"][role="textbox"]') ||
        document.querySelector('[role="textbox"]')
      );
    default:
      return null;
  }
}

// ═══════════════════════════════════════════
//   GET PAGE INFO
// ═══════════════════════════════════════════
function getPageInfo() {
  return {
    platform: PLATFORM,
    url:      window.location.href,
    title:    document.title
  };
}

// ═══════════════════════════════════════════
//   VISUAL AUTO-POST INDICATOR
// ═══════════════════════════════════════════
function showAutoPostIndicator(message) {
  let indicator = document.getElementById('autosocial-autopost');

  if (!indicator) {
    indicator             = document.createElement('div');
    indicator.id          = 'autosocial-autopost';
    indicator.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: linear-gradient(135deg, #6c63ff, #00d4aa);
      color: white;
      padding: 10px 16px;
      border-radius: 24px;
      font-size: 13px;
      font-family: Inter, sans-serif;
      font-weight: 600;
      z-index: 999999;
      box-shadow: 0 4px 20px rgba(108,99,255,0.5);
      display: flex;
      align-items: center;
      gap: 8px;
      transition: all 0.3s ease;
      max-width: 280px;
    `;
    document.body.appendChild(indicator);
  }

  indicator.innerHTML = `🤖 AutoSocial AI: ${message}`;

  // Auto remove after success
  if (message.includes('✅')) {
    setTimeout(() => indicator.remove(), 3000);
  }
}

// ═══════════════════════════════════════════
//   UTILITIES
// ═══════════════════════════════════════════
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isVisible(el) {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 &&
    window.getComputedStyle(el).visibility !== 'hidden' &&
    window.getComputedStyle(el).display    !== 'none';
}

function findByText(selector, text) {
  const elements = document.querySelectorAll(selector);
  return Array.from(elements).find(el =>
    el.textContent.trim().toLowerCase().includes(text.toLowerCase())
  );
}

// ═══════════════════════════════════════════
//   INITIALIZE
// ═══════════════════════════════════════════
function init() {
  if (PLATFORM === 'unknown') return;

  // Check if background sent auto-post command via storage
  chrome.storage.local.get(['pendingAutoPost'], async (result) => {
    if (result.pendingAutoPost &&
        result.pendingAutoPost.platform === PLATFORM) {

      const postData = result.pendingAutoPost;

      // Clear pending post immediately to avoid repeat
      await chrome.storage.local.remove(['pendingAutoPost']);

      console.log('AutoSocial AI: Pending auto-post found! Executing...');

      // Wait for page to fully load
      await sleep(3000);

      // Execute auto post
      const result2 = await handleAutoPost(
        postData.content,
        postData.platform
      );

      // Notify background of result
      chrome.runtime.sendMessage({
        type:    'AUTO_POST_RESULT',
        success: result2.success,
        postId:  postData.id,
        platform: PLATFORM
      });
    }
  });

  console.log(`AutoSocial AI ready on ${PLATFORM} ✅`);
}

// Run when page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}