/**
 * Bilingual (English + Urdu Script + Roman Urdu) Voice Command Parser.
 * Normalizes Arabic/Urdu Unicode character variations, strips diacritics and
 * punctuation, and supports flexible natural phrasing.
 */

export const VOICE_COMMANDS_HELP = {
  en: [
    { phrase: '"Start camera" / "Camera kholo"', desc: 'Turns on the live camera stream' },
    { phrase: '"Take a photo" / "Tasveer lo"', desc: 'Snaps a photo from the live camera' },
    { phrase: '"Describe surroundings" / "Mahol batao"', desc: 'Describes the scene around you' },
    { phrase: '"Read text" / "Text parho"', desc: 'Extracts & explains Urdu/English text' },
    { phrase: '"Check medicine" / "What is Panadol?"', desc: 'Reads medicine box & gives safe info' },
    { phrase: '"Convert 100 USD to PKR"', desc: 'Live currency conversion (USD, PKR, GBP, EUR, SAR, AED)' },
    { phrase: '"Check currency"', desc: 'Identifies Pakistani Rupee banknotes' },
    { phrase: '"Safety check" / "Khatra check karo"', desc: 'Scans for obstacles, stairs, or hazards' },
    { phrase: '"What color is this?"', desc: 'Identifies dominant colors & clothing' },
    { phrase: '"Repeat" / "Dobara bolo"', desc: 'Reads the last AI response aloud again' },
    { phrase: '"Stop speaking" / "Ruk jao"', desc: 'Immediately silences speech output' },
    { phrase: '"Switch to Urdu" / "Switch to English"', desc: 'Changes spoken & UI language' },
  ],
  ur: [
    { phrase: '"کیمرہ شروع کریں" / "Camera kholo"', desc: 'لائیو کیمرہ چلاتا ہے' },
    { phrase: '"تصویر کھینچیں" / "Tasveer lo"', desc: 'کیمرے سے تصویر لیتا ہے' },
    { phrase: '"ماحول بتائیں" / "Mahol batao"', desc: 'آس پاس کے ماحول کی وضاحت سناتا ہے' },
    { phrase: '"تحریر پڑھیں" / "Text parho"', desc: 'لکھی ہوئی اردو/انگریزی تحریر پڑھتا ہے' },
    { phrase: '"دوائی چیک کریں" / "Dawai parho"', desc: 'دوا کے ڈبے کی معلومات پڑھتا ہے' },
    { phrase: '"100 ڈالر کتنے روپے" / "USD to PKR"', desc: 'لائیو کرنسی کنورژن بتاتا ہے' },
    { phrase: '"کرنسی چیک کریں" / "Currency check karo"', desc: 'پاکستانی نوٹ کی شناخت کرتا ہے' },
    { phrase: '"خطرہ چیک کریں"', desc: 'رکاوٹوں اور سیڑھیوں کی فوری جانچ' },
    { phrase: '"دوبارہ بولیں" / "Dobara bolo"', desc: 'آخری جواب دوبارہ سناتا ہے' },
    { phrase: '"رک جائیں" / "Ruk jao"', desc: 'آواز فوراً بند کرتا ہے' },
  ],
};

/**
 * Normalize Urdu/Arabic script variations, strip diacritics, ZWNJ, and punctuation
 * so speech-recognition quirks (e.g. ك vs ک, ي vs ی, ه vs ہ) still match cleanly.
 */
export function normalizeVoiceText(rawText) {
  return (rawText || '')
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '') // Arabic/Urdu diacritics
    .replace(/[\u200B-\u200F\uFEFF]/g, '') // Zero-width joiners/marks
    .replace(/\u0643/g, '\u06A9') // Arabic kaf -> Urdu kaf (ک)
    .replace(/[\u064A\u0649]/g, '\u06CC') // Arabic yeh -> Urdu yeh (ی)
    .replace(/[\u06C1\u06BE\u0647]/g, '\u06C1') // Normalize heh variants (ہ / ھ / ه -> ہ)
    .replace(/[\u0622\u0623\u0625]/g, '\u0627') // Alef madda/hamza -> ا
    .replace(/[.,!?'"`،؛؟۔\-_/\\()]+/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesAny(normalized, phrases) {
  return phrases.some((p) => normalized.includes(normalizeVoiceText(p)));
}

const ROMAN_URDU_HINT_WORDS = new Set([
  'kholo', 'chalao', 'karo', 'tasveer', 'tasweer', 'mahol', 'mahaul', 'batao',
  'bataen', 'batayen', 'parho', 'padho', 'tehreer', 'dawai', 'dawa', 'rupay',
  'kitne', 'khatra', 'rukawat', 'rang', 'dobara', 'bolo', 'sunao', 'ruk',
  'jao', 'samne', 'kya', 'hai', 'hain', 'kahan', 'mujhe', 'likha', 'hua',
]);

export function detectUrduInput(rawText) {
  const text = (rawText || '').trim();
  if (!text) return false;
  if (/[\u0600-\u06FF]/.test(text)) return true;
  const words = text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  let hits = 0;
  for (const w of words) {
    if (ROMAN_URDU_HINT_WORDS.has(w)) hits += 1;
  }
  return hits >= 1 && words.some((w) =>
    ['kholo', 'tasveer', 'tasweer', 'mahol', 'mahaul', 'batao', 'parho', 'padho', 'dawai', 'khatra', 'dobara', 'rupay', 'kitne', 'kya'].includes(w)
  );
}

export function parseVoiceCommand(rawTranscript) {
  const transcript = (rawTranscript || '').trim();
  const normalized = normalizeVoiceText(transcript);
  const detectedLanguage = detectUrduInput(transcript) ? 'ur' : null;

  if (!normalized) {
    return { action: 'unknown', transcript, normalized, detectedLanguage };
  }

  // 1. Emergency stop / silence
  if (
    /\b(stop speaking|stop talking|be quiet|silence|mute|shut up|ruk jao|rukjao|chup|band karo|awaz band)\b/.test(
      normalized
    ) ||
    normalized === 'stop' ||
    matchesAny(normalized, ['آواز بند', 'رک جائیں', 'رک جاو', 'رک جاؤ', 'چپ', 'خاموش'])
  ) {
    return { action: 'stop_speaking', transcript, normalized };
  }

  // 2. Help / list commands
  if (
    /\b(help|what can i say|commands|madad)\b/.test(normalized) ||
    matchesAny(normalized, ['مدد', 'کمانڈز', 'کیا کہہ سکتا'])
  ) {
    return { action: 'help', transcript, normalized };
  }

  // 3. Language switching
  if (
    /\b(switch|change|speak|talk)\b.*\b(urdu)\b/.test(normalized) ||
    /\b(urdu mein|urdu on|urdu mode)\b/.test(normalized) ||
    normalized === 'urdu' ||
    matchesAny(normalized, ['اردو میں', 'اردو آن', 'اردو چلائیں'])
  ) {
    return { action: 'switch_urdu', transcript, normalized };
  }

  if (
    /\b(switch|change|speak|talk)\b.*\b(english)\b/.test(normalized) ||
    /\b(english mein|english on|english mode)\b/.test(normalized) ||
    normalized === 'english' ||
    matchesAny(normalized, ['انگریزی میں', 'انگریزی آن', 'انگریزی چلائیں'])
  ) {
    return { action: 'switch_english', transcript, normalized };
  }

  // 4. Repeat last response (English, Roman Urdu, Urdu script)
  if (
    /\b(repeat|say again|read again|dobara bolo|dobara sunao|phir bolo|phir se bolo|repeat karo)\b/.test(
      normalized
    ) ||
    matchesAny(normalized, ['دوبارہ بولیں', 'دوبارہ سنائیں', 'دہرائیں', 'پھر بولیں', 'دوبارہ بتائیں'])
  ) {
    return { action: 'repeat', transcript, normalized };
  }

  // 5. Navigation commands (before camera open/close)
  if (
    /\b(go to|open)\b.*\b(dashboard)\b/.test(normalized) ||
    matchesAny(normalized, ['ڈیش بورڈ کھولیں', 'ڈیش بورڈ پر جائیں'])
  ) {
    return { action: 'navigate', target: 'dashboard', transcript, normalized };
  }
  if (
    /\b(go to|open)\b.*\b(parkinson|parkinsons|motor)\b/.test(normalized) ||
    matchesAny(normalized, ['پارکنسن موڈ'])
  ) {
    return { action: 'navigate', target: 'parkinsons', transcript, normalized };
  }
  if (
    /\b(go to|open)\b.*\b(camera page)\b/.test(normalized) ||
    matchesAny(normalized, ['کیمرہ صفحہ'])
  ) {
    return { action: 'navigate', target: 'camera', transcript, normalized };
  }
  if (
    /\b(go to|open)\b.*\b(home|landing)\b/.test(normalized) ||
    matchesAny(normalized, ['ہوم صفحہ'])
  ) {
    return { action: 'navigate', target: 'landing', transcript, normalized };
  }
  if (/\b(go to|open)\b.*\b(about)\b/.test(normalized)) {
    return { action: 'navigate', target: 'about', transcript, normalized };
  }

  // 6. Camera Stop / Start
  if (
    /\b(stop|close|turn off|switch off|disable|band)\b.*\b(camera|cam)\b/.test(normalized) ||
    /\b(camera|cam)\b.*\b(band karo|band kar|off karo)\b/.test(normalized) ||
    matchesAny(normalized, ['کیمرہ بند', 'کیمرا بند'])
  ) {
    return { action: 'stop_camera', transcript, normalized };
  }

  if (
    /\b(start|open|turn on|switch on|enable|launch|activate)\b.*\b(camera|cam)\b/.test(normalized) ||
    /\b(camera|cam)\b.*\b(kholo|khol|chalao|chala|on karo|start karo|shuru karo)\b/.test(normalized) ||
    normalized === 'camera' ||
    matchesAny(normalized, ['کیمرہ شروع', 'کیمرا شروع', 'کیمرہ کھول', 'کیمرا کھول', 'کیمرہ چلا', 'کیمرہ آن'])
  ) {
    return { action: 'start_camera', transcript, normalized };
  }

  // 7. Capture Photo
  if (
    /\b(take|capture|snap|click)\b.*\b(photo|picture|pic|image|snapshot)\b/.test(normalized) ||
    /\b(tasveer|tasweer|photo|pic)\b.*\b(lo|lein|le lo|khaincho|kheencho|kheench|utaro)\b/.test(
      normalized
    ) ||
    normalized === 'capture' ||
    matchesAny(normalized, ['تصویر کھینچ', 'تصویر لیں', 'تصویر لو', 'فوٹو لیں', 'فوٹو کھینچ'])
  ) {
    return { action: 'capture', transcript, normalized };
  }

  if (
    /\b(clear|delete|remove)\b.*\b(photo|picture|image)\b/.test(normalized) ||
    matchesAny(normalized, ['تصویر صاف', 'تصویر ہٹائیں'])
  ) {
    return { action: 'clear_image', transcript, normalized };
  }

  // 8. Safety / Hazard Scan
  if (
    /\b(safety|hazard|hazards|obstacle|obstacles|stair|stairs|staircase|khatra|rukawat)\b/.test(
      normalized
    ) ||
    matchesAny(normalized, ['خطرہ چیک', 'خطرہ دیکھ', 'رکاوٹ چیک', 'سیڑھی'])
  ) {
    return { action: 'safety_scan', transcript, normalized };
  }

  // 9. Color Helper
  if (
    /\b(color|colour|colors|colours|rang)\b/.test(normalized) ||
    matchesAny(normalized, ['رنگ بتا', 'کون سا رنگ', 'رنگ چیک'])
  ) {
    return { action: 'identify_colors', transcript, normalized };
  }

  // 10. Medicine Assistant (photo OR text question)
  if (
    /\b(medicine|medication|tablet|capsule|syrup|pill|panadol|brufen|augmentin|paracetamol|dawai|dawa)\b/.test(
      normalized
    ) ||
    matchesAny(normalized, ['دوائی', 'دوا', 'میڈیسن', 'گولی', 'شربت'])
  ) {
    return { action: 'medicine_info', transcript, normalized };
  }

  // 11. Live Currency Conversion (check before generic banknote check)
  const mentionsCurrencyUnit =
    /\b(usd|pkr|gbp|eur|sar|aed|cad|aud|inr|dollar|dollars|pound|pounds|euro|riyal|dirham|rupee|rupees|rupay)\b/.test(
      normalized
    ) || matchesAny(normalized, ['ڈالر', 'پاؤنڈ', 'یورو', 'ریال', 'درہم', 'روپے']);

  const mentionsConversionCue =
    /\b(convert|conversion|exchange|rate|kitne|kitna|into|to|in)\b/.test(normalized) ||
    /\d/.test(normalized) ||
    matchesAny(normalized, ['کتنے', 'بدل', 'تبدیل', 'شرح']);

  if (mentionsCurrencyUnit && mentionsConversionCue) {
    return { action: 'convert_currency', transcript, normalized };
  }

  // 12. Banknote / Currency Recognition
  if (
    /\b(currency|banknote|bank note|note|pkr)\b/.test(normalized) ||
    matchesAny(normalized, ['کرنسی', 'نوٹ پہچان', 'نوٹ چیک', 'کتنے کا نوٹ'])
  ) {
    return { action: 'check_currency', transcript, normalized };
  }

  // 13. Smart OCR / Read Text
  if (
    /\b(read|scan)\b.*\b(text|label|sign|book|document|notice|menu|this|it)\b/.test(normalized) ||
    /\b(text|tehreer|likha hua|likha)\b.*\b(parho|parh|padho|read)\b/.test(normalized) ||
    /\b(parh kar sunao|parho)\b/.test(normalized) ||
    /\bocr\b/.test(normalized) ||
    matchesAny(normalized, ['تحریر پڑھ', 'لکھا ہوا پڑھ', 'متن پڑھ', 'پڑھ کر سنا'])
  ) {
    return { action: 'read_text', transcript, normalized };
  }

  // 14. Describe Surroundings
  if (
    /\b(describe|explain)\b.*\b(surroundings|scene|around|environment|view|room)\b/.test(
      normalized
    ) ||
    /\b(mahol|mahaul|ird gird|as pas|aas paas)\b.*\b(batao|bata|bataen|dikhao)\b/.test(normalized) ||
    /\b(samne kya hai|what is around)\b/.test(normalized) ||
    normalized === 'describe' ||
    matchesAny(normalized, ['ماحول بتا', 'ماحول کی وضاحت', 'آس پاس', 'ارد گرد', 'سامنے کیا'])
  ) {
    return { action: 'describe_scene', transcript, normalized };
  }

  return { action: 'ask_question', transcript, normalized, detectedLanguage };
}
