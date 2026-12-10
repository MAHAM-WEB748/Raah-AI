/**
 * Realistic sample scenarios for hackathon demonstrations.
 * Creates real JPEG File objects on HTML5 canvas so users/judges can test
 * live Gemini API analysis even without a physical webcam or printed items nearby.
 */

export const SAMPLE_SCENARIOS = [
  {
    id: 'medicine',
    title: 'Pakistani Medicine Box',
    titleUr: 'دوا کا ڈبہ (اردو / انگریزی)',
    recommendedMode: 'ocr',
    description: 'Panadol Extra label with dosage & Urdu instructions for Smart OCR.',
    samplePreviewNote:
      'Sample Demo Reference (Not Live AI): Displays a Panadol 500mg medicine strip card with English & Urdu dosage text for testing Smart OCR.',
  },
  {
    id: 'currency',
    title: 'PKR 500 Banknote Card',
    titleUr: '500 روپے کا نوٹ',
    recommendedMode: 'currency',
    description: 'Visual banknote reference card for testing Currency Recognition.',
    samplePreviewNote:
      'Sample Demo Reference (Not Live AI): Greenish PKR 500 reference illustration for testing Currency Recognition.',
  },
  {
    id: 'scene',
    title: 'Room Table & Objects',
    titleUr: 'کمرے کی میز اور اشیاء',
    recommendedMode: 'scene',
    description: 'Table with water bottle, teacup, chair, and doorway for Scene/Voice Q&A.',
    samplePreviewNote:
      'Sample Demo Reference (Not Live AI): Indoor scene showing a table, bottle, chair, and exit sign for Scene & Voice testing.',
  },
];

function drawMedicineCard(ctx, w, h) {
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(40, 40, w - 80, h - 80);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(55, 55, w - 110, h - 110);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(55, 55, w - 110, 95);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('PANADOL EXTRA', 85, 118);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Paracetamol 500mg + Caffeine 65mg', 85, 195);

  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('Dosage: 1-2 tablets every 4-6 hours.', 85, 248);
  ctx.fillText('Do not exceed 8 tablets in 24 hours.', 85, 286);
  ctx.fillText('Expiry Date: 12/2027  |  Price: Rs. 145', 85, 330);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('پیناڈول ایکسٹرا — خوراک: 1 سے 2 گولیاں', 85, 400);
  ctx.font = '24px sans-serif';
  ctx.fillText('بچوں کی پہنچ سے دور رکھیں', 85, 445);
}

function drawCurrencyCard(ctx, w, h) {
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#14532d';
  ctx.fillRect(60, 90, w - 120, h - 180);

  ctx.strokeStyle = '#bbf7d0';
  ctx.lineWidth = 6;
  ctx.strokeRect(78, 108, w - 156, h - 216);

  ctx.fillStyle = '#dcfce7';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('STATE BANK OF PAKISTAN', 110, 165);
  ctx.fillText('بینک دولت پاکستان', 480, 165);

  ctx.font = 'bold 96px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('500', 110, 315);
  ctx.fillText('۵۰۰', 560, 315);

  ctx.font = 'bold 28px sans-serif';
  ctx.fillStyle = '#bbf7d0';
  ctx.fillText('FIVE HUNDRED RUPEES  |  پانچ سو روپے', 135, 395);
}

function drawSceneCard(ctx, w, h) {
  // Wall & floor
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, w, 340);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 340, w, h - 340);

  // Doorway on left
  ctx.fillStyle = '#475569';
  ctx.fillRect(60, 70, 140, 270);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(85, 35, 90, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('EXIT', 108, 55);

  // Wooden table in center-right
  ctx.fillStyle = '#92400e';
  ctx.fillRect(280, 290, 380, 30);
  ctx.fillRect(300, 320, 25, 140);
  ctx.fillRect(615, 320, 25, 140);

  // Water bottle on right side of table
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(545, 185, 50, 105);
  ctx.fillStyle = '#0369a1';
  ctx.fillRect(558, 168, 24, 18);

  // Teacup on left side of table
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(340, 240, 55, 50);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(345, 242, 45, 10);

  // Chair beside table
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(695, 220, 22, 235);
  ctx.fillRect(695, 330, 95, 20);
  ctx.fillRect(770, 350, 20, 105);
}

export async function createSampleImageFile(scenarioId) {
  const canvas = document.createElement('canvas');
  canvas.width = 860;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');

  if (scenarioId === 'medicine') {
    drawMedicineCard(ctx, canvas.width, canvas.height);
  } else if (scenarioId === 'currency') {
    drawCurrencyCard(ctx, canvas.width, canvas.height);
  } else {
    drawSceneCard(ctx, canvas.width, canvas.height);
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  return new File([blob], `sample-${scenarioId}.jpg`, { type: 'image/jpeg' });
}
