import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const EMO6_SCHEMA = {
  type: 'object',
  properties: {
    primaryEmotion: {
      type: 'string',
      enum: ['frustration', 'anxiety', 'fatigue', 'confusion', 'hope', 'joy'],
      description: 'The dominant EMO-6 emotion class.',
    },
    secondaryEmotion: {
      type: 'string',
      enum: ['none', 'frustration', 'anxiety', 'fatigue', 'confusion', 'hope', 'joy'],
      description: 'Secondary co-occurring EMO-6 emotion class, or none.',
    },
    confidence: {
      type: 'number',
      description: 'Calibrated confidence score between 0.0 and 1.0.',
    },
    ambiguityFlag: {
      type: 'boolean',
      description: 'True if the utterance contains mixed emotions, irony/sarcasm, or ambiguous dialect markers.',
    },
    ambiguityNote: {
      type: 'string',
      description: 'Brief Arabic note explaining ambiguity, sarcasm, or mixed affective cues.',
    },
    detectedDialectRegion: {
      type: 'string',
      enum: ['baghdadi', 'southern', 'mosuli', 'western', 'general'],
      description: 'Most likely Iraqi dialect sub-variety.',
    },
    scores: {
      type: 'object',
      properties: {
        frustration: { type: 'number', description: 'Probability 0..1 for إحباط / غضب' },
        anxiety: { type: 'number', description: 'Probability 0..1 for قلق / توتر' },
        fatigue: { type: 'number', description: 'Probability 0..1 for حزن / إجهاد' },
        confusion: { type: 'number', description: 'Probability 0..1 for حيرة / دهشة' },
        hope: { type: 'string', description: 'Unused placeholder overridden below' },
      },
    },
    probabilityDistribution: {
      type: 'object',
      properties: {
        frustration: { type: 'number' },
        anxiety: { type: 'number' },
        fatigue: { type: 'number' },
        confusion: { type: 'number' },
        hope: { type: 'number' },
        joy: { type: 'number' },
      },
      required: ['frustration', 'anxiety', 'fatigue', 'confusion', 'hope', 'joy'],
    },
    valence: {
      type: 'number',
      description: 'Emotional valence from -1.0 (very negative) to +1.0 (very positive).',
    },
    arousal: {
      type: 'number',
      description: 'Emotional arousal/intensity from 0.0 (calm) to 1.0 (high activation).',
    },
    linguisticMarkers: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          phrase: { type: 'string', description: 'Exact Iraqi word or expression from the input.' },
          role: { type: 'string', description: 'Grammatical/pragmatic role in Arabic.' },
          affectiveEffect: { type: 'string', description: 'How this marker shapes the EMO-6 label in Arabic.' },
        },
        required: ['phrase', 'role', 'affectiveEffect'],
      },
    },
    linguisticExplanation: {
      type: 'string',
      description: 'Detailed, scholarly Arabic explanation of Iraqi dialect phonology/syntax/pragmatics and affective cues.',
    },
    educationalResponse: {
      type: 'object',
      properties: {
        strategyTitle: { type: 'string', description: 'Short Arabic pedagogical strategy title.' },
        empatheticReply: { type: 'string', description: 'Warm, respectful, culturally appropriate response in clear Arabic suitable for a student or citizen.' },
        actionSteps: {
          type: 'array',
          items: { type: 'string' },
          description: '3 concrete actionable steps tailored to the context.',
        },
        escalationLevel: {
          type: 'string',
          enum: ['routine', 'supportive', 'priority'],
          description: 'Recommended follow-up priority.',
        },
      },
      required: ['strategyTitle', 'empatheticReply', 'actionSteps', 'escalationLevel'],
    },
    modelBaselineNote: {
      type: 'string',
      description: 'Concise Arabic academic disclaimer noting this is a preliminary LLM assessment requiring validation against an independent human-reviewed Iraqi corpus.',
    },
  },
  required: [
    'primaryEmotion',
    'secondaryEmotion',
    'confidence',
    'ambiguityFlag',
    'ambiguityNote',
    'detectedDialectRegion',
    'probabilityDistribution',
    'valence',
    'arousal',
    'linguisticMarkers',
    'linguisticExplanation',
    'educationalResponse',
    'modelBaselineNote',
  ],
};

// Clean schema without the accidental placeholder field
const CLEAN_EMO6_SCHEMA = {
  type: 'object',
  properties: {
    primaryEmotion: EMO6_SCHEMA.properties.primaryEmotion,
    secondaryEmotion: EMO6_SCHEMA.properties.secondaryEmotion,
    confidence: EMO6_SCHEMA.properties.confidence,
    ambiguityFlag: EMO6_SCHEMA.properties.ambiguityFlag,
    ambiguityNote: EMO6_SCHEMA.properties.ambiguityNote,
    detectedDialectRegion: EMO6_SCHEMA.properties.detectedDialectRegion,
    probabilityDistribution: EMO6_SCHEMA.properties.probabilityDistribution,
    valence: EMO6_SCHEMA.properties.valence,
    arousal: EMO6_SCHEMA.properties.arousal,
    linguisticMarkers: EMO6_SCHEMA.properties.linguisticMarkers,
    linguisticExplanation: EMO6_SCHEMA.properties.linguisticExplanation,
    educationalResponse: EMO6_SCHEMA.properties.educationalResponse,
    modelBaselineNote: EMO6_SCHEMA.properties.modelBaselineNote,
  },
  required: EMO6_SCHEMA.required,
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function normalizeDistribution(dist: Record<string, number>) {
  const keys = ['frustration', 'anxiety', 'fatigue', 'confusion', 'hope', 'joy'] as const;
  const clamped: Record<string, number> = {};
  let sum = 0;
  for (const k of keys) {
    const val = Number(dist?.[k]);
    const safe = Number.isFinite(val) && val > 0 ? val : 0.001;
    clamped[k] = safe;
    sum += safe;
  }
  const normalized: Record<string, number> = {};
  for (const k of keys) {
    normalized[k] = Math.round((clamped[k] / sum) * 1000) / 1000;
  }
  return normalized;
}

app.post('/api/analyze', async (req: Request, res: Response) => {
  try {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const domain =
      req.body?.domain === 'energy' || req.body?.domain === 'general'
        ? req.body.domain
        : 'education';
    const dialectHint =
      typeof req.body?.dialectRegion === 'string' ? req.body.dialectRegion : 'auto';

    if (!rawText || rawText.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال جملة عراقية صالحة للتحليل.' });
      return;
    }
    if (rawText.length > 1000) {
      res.status(400).json({ error: 'الحد الأقصى لطول الجملة هو 1000 حرف.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'مفتاح Gemini API غير مهيأ على الخادم. يرجى التأكد من إعداده في لوحة Settings > Secrets.',
      });
      return;
    }

    const domainLabel =
      domain === 'energy'
        ? 'خدمات مزودي الطاقة والكهرباء (شكاوى المشتركين، الانقطاعات، الفوترة، الصيانة)'
        : domain === 'general'
          ? 'تواصل عام باللهجة العراقية'
          : 'السياق التعليمي والأكاديمي (الطلاب، المواد الدراسية، الفهم، الامتحانات)';

    const systemInstruction = `أنت باحث متخصص في اللسانيات الحاسوبية وتحليل المشاعر في اللهجة العراقية وفق إطار EMO-6 المقترح.
الفئات الست لإطار EMO-6 هي حصراً:
- frustration (إحباط / غضب)
- anxiety (قلق / توتر)
- fatigue (حزن / إجهاد)
- confusion (حيرة / دهشة)
- hope (رضا / أمل)
- joy (فرح / إيجابية)

المطلوب تحليل الجملة العراقية بدقة أكاديمية وموضوعية:
1. تحديد الشعور الأساسي والشعور الثانوي المحتمل مع توزيع احتمالي متكامل مجموع قيمه يقارب 1.0 عبر الفئات الست.
2. تقدير مدى الثقة (0 إلى 1) ورصد وجود غموض أو سخرية أو مشاعر مختلطة.
3. تحديد المؤشرات اللهجية العراقية (مثال: «والله»، «ما»، «كل ما»، «هواي»، «شكو»، «خرب»، «تعبت») وتوضيح أثرها الدلالي والعاطفي بدقة نحوية وتداولية.
4. تقديم استجابة مناسبة للسياق المحدد (تعليمية متعاطفة وقابلة للتطبيق، أو استجابة خدمة مشتركين مهنية في سياق الطاقة).
5. تضمين تنبيه أكاديمي موجز بأن هذا التقييم أولي ولا يُعدّ إثباتاً لصحة إطار EMO-6 قبل اختباره على مجموعة بيانات عراقية مستقلة ومراجعة بشرية.

استجب باللغة العربية الواضحة والرصينة وفق مخطط JSON المحدد فقط.`;

    const prompt = `الجملة العراقية المراد تحليلها:
«${rawText}»
السياق: ${domainLabel}
تلميح اللهجة: ${dialectHint}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CLEAN_EMO6_SCHEMA,
      },
      store: false,
    });

    const outputText = interaction.output_text?.trim();
    if (!outputText) {
      res.status(502).json({ error: 'لم يرجع النموذج نتيجة نصية قابلة للقراءة.' });
      return;
    }

    const parsed = JSON.parse(outputText);
    const normalizedScores = normalizeDistribution(parsed.probabilityDistribution || {});

    res.json({
      inputText: rawText,
      domain,
      modelUsed: 'gemini-helium',
      ...parsed,
      confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0.7)),
      valence: Math.max(-1, Math.min(1, Number(parsed.valence) || 0)),
      arousal: Math.max(0, Math.min(1, Number(parsed.arousal) || 0.5)),
      probabilityDistribution: normalizedScores,
      analyzedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Error in /api/analyze:', err);
    const message =
      err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء تحليل الجملة.';
    const status =
      message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')
        ? 403
        : message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : 500;
    res.status(status).json({
      error:
        status === 403
          ? 'تعذر التحقق من مفتاح Gemini API. يرجى مراجعة الإعداد في لوحة Settings > Secrets.'
          : status === 429
            ? 'تم بلوغ حد الحصة المؤقت للخدمة. يرجى المحاولة بعد قليل.'
            : `تعذر إتمام التحليل عبر الخادم: ${message}`,
    });
  }
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', hasGeminiKey: Boolean(getGeminiClient()) });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const PORT = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EMO-6 Platform server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
