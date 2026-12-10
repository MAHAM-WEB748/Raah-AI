/**
 * Bilingual (English + Urdu) Voice Command Parser for Blind Hands-Free Mode.
 * Handles natural phrasing (e.g. "open the camera", "can you read this label")
 * and falls back to conversational Gemini Voice Q&A for general questions.
 */

export const VOICE_COMMANDS_HELP = {
  en: [
    { phrase: '"Start camera" / "Open the camera"', desc: 'Turns on the live camera stream' },
    { phrase: '"Take a photo" / "Capture"', desc: 'Snaps a photo from the live camera' },
    { phrase: '"Describe surroundings"', desc: 'Snaps or uses photo and describes scene' },
    { phrase: '"Read text"', desc: 'Extracts & explains Urdu/English text' },
    { phrase: '"Check currency"', desc: 'Identifies Pakistani Rupee banknotes' },
    { phrase: '"Safety check"', desc: 'Quick scan for obstacles, stairs, or hazards' },
    { phrase: '"What color is this?"', desc: 'Identifies dominant colors & clothing' },
    { phrase: '"Repeat"', desc: 'Reads the last AI response aloud again' },
    { phrase: '"Stop speaking"', desc: 'Immediately silences speech output' },
    { phrase: '"Switch to Urdu" / "Switch to English"', desc: 'Changes spoken & UI language' },
    { phrase: 'Any other question', desc: 'Asks RaahAI directly about your scene' },
  ],
  ur: [
    { phrase: '"کیمرہ شروع کریں" / "Start camera"', desc: 'لائیو کیمرہ چلاتا ہے' },
    { phrase: '"تصویر کھینچیں" / "Capture"', desc: 'کیمرے سے تصویر لیتا ہے' },
    { phrase: '"ماحول بتائیں" / "Describe"', desc: 'آس پاس کے ماحول کی وضاحت سناتا ہے' },
    { phrase: '"تحریر پڑھیں" / "Read text"', desc: 'لکھی ہوئی اردو/انگریزی تحریر پڑھتا ہے' },
    { phrase: '"کرنسی چیک کریں" / "Currency"', desc: 'پاکستانی نوٹ کی شناخت کرتا ہے' },
    { phrase: '"خطرہ چیک کریں" / "Safety check"', desc: 'رکاوٹوں اور سیڑھیوں کی فوری جانچ' },
    { phrase: '"رنگ بتائیں" / "Check colors"', desc: 'کپڑوں یا چیزوں کا رنگ بتاتا ہے' },
    { phrase: '"دہرائیں" / "Repeat"', desc: 'آخری جواب دوبارہ سناتا ہے' },
    { phrase: '"رک جائیں" / "Stop"', desc: 'آواز فوراً بند کرتا ہے' },
  ],
};

function matchesAny(text, keywords) {
  return keywords.some((kw) => text.includes(kw));
}

export function parseVoiceCommand(rawTranscript) {
  const transcript = (rawTranscript || '').trim();
  const normalized = transcript
    .toLowerCase()
    .replace(/[.,!?'"`]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return { action: 'unknown', transcript };
  }

  if (
    /\b(stop speaking|stop talking|be quiet|silence|shut up)\b/.test(normalized) ||
    normalized === 'stop' ||
    matchesAny(normalized, ['آواز بند', 'رک جائیں', 'چپ'])
  ) {
    return { action: 'stop_speaking', transcript };
  }

  if (
    /\b(help|what can i say|commands)\b/.test(normalized) ||
    matchesAny(normalized, ['مدد', 'کمانڈز'])
  ) {
    return { action: 'help', transcript };
  }

  if (
    /\b(switch|change|speak)\b.*\b(urdu)\b/.test(normalized) ||
    normalized === 'urdu' ||
    matchesAny(normalized, ['اردو میں', 'اردو آن'])
  ) {
    return { action: 'switch_urdu', transcript };
  }

  if (
    /\b(switch|change|speak)\b.*\b(english)\b/.test(normalized) ||
    normalized === 'english' ||
    matchesAny(normalized, ['انگریزی میں', 'انگریزی آن'])
  ) {
    return { action: 'switch_english', transcript };
  }

  if (
    /\b(repeat|say again|read again)\b/.test(normalized) ||
    matchesAny(normalized, ['دہرائیں', 'دوبارہ سنائیں'])
  ) {
    return { action: 'repeat', transcript };
  }

  // Page navigation commands (check before camera start/stop so "open camera page" navigates)
  if (/\b(go to|open)\b.*\b(dashboard)\b/.test(normalized) || matchesAny(normalized, ['ڈیش بورڈ کھولیں'])) {
    return { action: 'navigate', target: 'dashboard', transcript };
  }
  if (/\b(go to|open)\b.*\b(camera page)\b/.test(normalized) || matchesAny(normalized, ['کیمرہ صفحہ'])) {
    return { action: 'navigate', target: 'camera', transcript };
  }
  if (/\b(go to|open)\b.*\b(home|landing)\b/.test(normalized) || matchesAny(normalized, ['ہوم صفحہ'])) {
    return { action: 'navigate', target: 'landing', transcript };
  }
  if (/\b(go to|open)\b.*\b(about)\b/.test(normalized)) {
    return { action: 'navigate', target: 'about', transcript };
  }

  if (
    /\b(stop|close|turn off|switch off|disable)\b.*\b(camera|cam)\b/.test(normalized) ||
    matchesAny(normalized, ['کیمرہ بند'])
  ) {
    return { action: 'stop_camera', transcript };
  }

  if (
    /\b(start|open|turn on|switch on|enable|launch|activate)\b.*\b(camera|cam)\b/.test(normalized) ||
    normalized === 'camera' ||
    matchesAny(normalized, ['کیمرہ شروع', 'کیمرہ کھول'])
  ) {
    return { action: 'start_camera', transcript };
  }

  if (
    /\b(take|capture|snap|click)\b.*\b(photo|picture|pic|image|snapshot)\b/.test(normalized) ||
    normalized === 'capture' ||
    matchesAny(normalized, ['تصویر کھینچ', 'تصویر لیں'])
  ) {
    return { action: 'capture', transcript };
  }

  if (
    /\b(clear|delete|remove)\b.*\b(photo|picture|image)\b/.test(normalized) ||
    matchesAny(normalized, ['تصویر صاف'])
  ) {
    return { action: 'clear_image', transcript };
  }

  if (
    /\b(safety|hazard|hazards|obstacle|obstacles|stair|stairs|staircase)\b/.test(normalized) ||
    matchesAny(normalized, ['خطرہ چیک', 'رکاوٹ'])
  ) {
    return { action: 'safety_scan', transcript };
  }

  if (
    /\b(color|colour|colors|colours)\b/.test(normalized) ||
    matchesAny(normalized, ['رنگ بتا', 'کون سا رنگ'])
  ) {
    return { action: 'identify_colors', transcript };
  }

  if (
    /\b(currency|banknote|bank note|rupees|rupee|note|pkr)\b/.test(normalized) ||
    /\bhow much money\b/.test(normalized) ||
    matchesAny(normalized, ['کرنسی', 'نوٹ پہچان', 'کتنے روپے'])
  ) {
    return { action: 'check_currency', transcript };
  }

  if (
    /\b(read|scan)\b.*\b(text|label|sign|medicine|book|document|notice|menu|this|it)\b/.test(normalized) ||
    /\bocr\b/.test(normalized) ||
    matchesAny(normalized, ['تحریر پڑھ', 'لکھا ہوا پڑھ'])
  ) {
    return { action: 'read_text', transcript };
  }

  if (
    /\b(describe|explain)\b.*\b(surroundings|scene|around|environment|view|room)\b/.test(normalized) ||
    /\bwhat is around\b/.test(normalized) ||
    normalized === 'describe' ||
    matchesAny(normalized, ['ماحول بتا', 'ماحول کی وضاحت'])
  ) {
    return { action: 'describe_scene', transcript };
  }

  return { action: 'ask_question', transcript };
}
