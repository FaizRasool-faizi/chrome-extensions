// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — IMAGE GENERATOR
//   Zentic Studio
//   FREE APIs: Pollinations.AI + HuggingFace
// ═══════════════════════════════════════════

// ── PLATFORM DIMENSIONS ──
const PLATFORM_SIZES = {
  linkedin: { width: 1200, height: 627,  label: 'LinkedIn'  },
  twitter:  { width: 1200, height: 675,  label: 'Twitter'   },
  facebook: { width: 1200, height: 630,  label: 'Facebook'  },
  square:   { width: 1080, height: 1080, label: 'Square'    }
};

// ── STYLE PROMPTS ──
const STYLE_PROMPTS = {
  professional: 'professional, clean, corporate, high quality, sharp focus, studio lighting',
  creative:     'creative, vibrant colors, artistic, dynamic composition, eye-catching',
  minimal:      'minimalist, white background, clean lines, simple, elegant, modern design',
  tech:         'futuristic, technology, digital, neon lights, dark background, cyberpunk aesthetic',
  nature:       'nature, calm, serene, natural lighting, green, peaceful, organic',
  abstract:     'abstract art, geometric shapes, colorful, surreal, artistic, contemporary'
};

// ── NEGATIVE PROMPTS (what to avoid) ──
const NEGATIVE_PROMPT = [
  'blurry', 'low quality', 'distorted', 'ugly',
  'watermark', 'text overlay', 'nsfw', 'violent',
  'cartoon faces', 'deformed hands'
].join(', ');

// ═══════════════════════════════════════════
//   BUILD ENHANCED PROMPT
//   Groq AI improves the user's basic topic
//   into a detailed image generation prompt
// ═══════════════════════════════════════════
async function buildEnhancedPrompt(topic, style, platform, backendUrl) {
  try {
    const response = await fetch(`${backendUrl}/enhance-prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, style, platform })
    });

    const data = await response.json();
    if (data.success) return data.prompt;

  } catch (error) {
    console.log('Prompt enhancement failed, using basic prompt');
  }

  // Fallback: build prompt manually
  const styleDesc = STYLE_PROMPTS[style] || STYLE_PROMPTS.professional;
  return `${topic}, ${styleDesc}, social media post image, high resolution`;
}

// ═══════════════════════════════════════════
//   GENERATE WITH POLLINATIONS.AI
//   100% Free, No API Key Required
// ═══════════════════════════════════════════
async function generateWithPollinations(prompt, platform) {
  const size        = PLATFORM_SIZES[platform] || PLATFORM_SIZES.linkedin;
  const encoded     = encodeURIComponent(prompt);
  const seed        = Math.floor(Math.random() * 999999);

  // Pollinations URL format
  const imageUrl = `https://image.pollinations.ai/prompt/${encoded}?width=${size.width}&height=${size.height}&seed=${seed}&nologo=true&enhance=true`;

  console.log('Generating with Pollinations.AI...');
  console.log('URL:', imageUrl);

  // Verify image loads
  await verifyImageUrl(imageUrl);

  return {
    url:     imageUrl,
    engine:  'Pollinations.AI',
    prompt:  prompt,
    size:    `${size.width}x${size.height}`,
    platform: size.label
  };
}

// ═══════════════════════════════════════════
//   GENERATE WITH HUGGING FACE
//   Free tier — Stable Diffusion XL
// ═══════════════════════════════════════════
async function generateWithHuggingFace(prompt, platform, apiKey) {
  if (!apiKey) {
    throw new Error('Hugging Face API key required. Get free key at huggingface.co');
  }

  const size = PLATFORM_SIZES[platform] || PLATFORM_SIZES.linkedin;

  // Use SDXL model
  const HF_MODEL = 'stabilityai/stable-diffusion-xl-base-1.0';
  const HF_URL   = `https://api-inference.huggingface.co/models/${HF_MODEL}`;

  console.log('Generating with Hugging Face SDXL...');

  const response = await fetch(HF_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type':  'application/json'
    },
    body: JSON.stringify({
      inputs: prompt,
      parameters: {
        negative_prompt: NEGATIVE_PROMPT,
        width:           Math.min(size.width, 1024),
        height:          Math.min(size.height, 1024),
        num_inference_steps: 30,
        guidance_scale:  7.5
      }
    })
  });

  if (!response.ok) {
    const error = await response.text();

    if (response.status === 503) {
      throw new Error('Model is loading (cold start). Please wait 20 seconds and try again.');
    }
    if (response.status === 401) {
      throw new Error('Invalid Hugging Face API key.');
    }

    throw new Error(`HuggingFace error: ${response.status}`);
  }

  // Response is a binary image blob
  const blob      = await response.blob();
  const objectUrl = URL.createObjectURL(blob);

  return {
    url:      objectUrl,
    blob:     blob,
    engine:   'Hugging Face SDXL',
    prompt:   prompt,
    size:     `${size.width}x${size.height}`,
    platform: size.label
  };
}

// ═══════════════════════════════════════════
//   VERIFY IMAGE URL LOADS
// ═══════════════════════════════════════════
function verifyImageUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timeout = setTimeout(() => {
      reject(new Error('Image generation timed out (30s). Please try again.'));
    }, 30000);

    img.onload = () => {
      clearTimeout(timeout);
      resolve(true);
    };

    img.onerror = () => {
      clearTimeout(timeout);
      reject(new Error('Failed to generate image. Try a different topic.'));
    };

    img.src = url;
  });
}

// ═══════════════════════════════════════════
//   MAIN GENERATE FUNCTION
//   Called by popup.js
// ═══════════════════════════════════════════
async function generateImage({
  topic,
  platform,
  style,
  engine,
  hfApiKey,
  backendUrl
}) {
  // Step 1: Enhance prompt with AI
  const enhancedPrompt = await buildEnhancedPrompt(
    topic, style, platform, backendUrl
  );

  console.log('Enhanced prompt:', enhancedPrompt);

  // Step 2: Generate image
  if (engine === 'huggingface') {
    return await generateWithHuggingFace(
      enhancedPrompt, platform, hfApiKey
    );
  } else {
    // Default: Pollinations.AI
    return await generateWithPollinations(enhancedPrompt, platform);
  }
}

// ═══════════════════════════════════════════
//   DOWNLOAD IMAGE
// ═══════════════════════════════════════════
async function downloadImage(imageResult, filename) {
  try {
    let blob;

    if (imageResult.blob) {
      // HuggingFace returns blob directly
      blob = imageResult.blob;
    } else {
      // Pollinations returns URL — fetch it
      const response = await fetch(imageResult.url);
      blob = await response.blob();
    }

    const url  = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href     = url;
    link.download = filename || `autosocial-${Date.now()}.png`;
    link.click();

    // Cleanup
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;

  } catch (error) {
    console.error('Download error:', error);
    throw new Error('Download failed: ' + error.message);
  }
}

export {
  generateImage,
  downloadImage,
  PLATFORM_SIZES,
  STYLE_PROMPTS
};