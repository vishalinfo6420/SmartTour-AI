import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PAYMENT_TEST_SECRET =
  process.env.RAZORPAY_KEY_SECRET || 'smarttour_local_test_hmac_key_only';

// Server-side shared Gemini client
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Idempotency store for test-mode booking orders
const orderStore = new Map<
  string,
  {
    orderId: string;
    amountInr: number;
    eventId: string;
    quantity: number;
    createdAt: string;
  }
>();

function describeWmoCode(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code === 45 || code === 48) return 'Fog / mist';
  if (code >= 51 && code <= 57) return 'Light drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow / sleet';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Mixed conditions';
}

function getGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|401|403|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message:
        'Gemini API access denied or key invalid. Check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return {
      status: 429,
      message:
        'Gemini API quota reached (429). Please retry shortly or check your key tier in Settings > Secrets.',
    };
  }
  return { status: 500, message: raw || 'Upstream Gemini API error.' };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 1. Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'SmartTour AI Server',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // 2. Real Live Weather Proxy (Open-Meteo — no API key required)
  app.get('/api/weather', async (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const city = String(req.query.city || 'Selected City');

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: 'Valid lat and lon query parameters are required.' });
      return;
    }

    try {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', String(lat));
      url.searchParams.set('longitude', String(lon));
      url.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day'
      );
      url.searchParams.set(
        'daily',
        'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
      );
      url.searchParams.set('timezone', 'Asia/Kolkata');
      url.searchParams.set('forecast_days', '5');

      const upstream = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) });
      if (!upstream.ok) {
        res
          .status(502)
          .json({ error: `Open-Meteo returned HTTP ${upstream.status}.` });
        return;
      }

      const data = (await upstream.json()) as {
        current: {
          temperature_2m: number;
          relative_humidity_2m: number;
          weather_code: number;
          wind_speed_10m: number;
          is_day: number;
        };
        daily: {
          time: string[];
          temperature_2m_max: number[];
          temperature_2m_min: number[];
          precipitation_probability_max: number[];
          weather_code: number[];
        };
      };

      res.json({
        city,
        fetchedAt: new Date().toISOString(),
        current: {
          temperatureC: Math.round(data.current.temperature_2m * 10) / 10,
          humidity: data.current.relative_humidity_2m,
          windSpeedKmh: Math.round(data.current.wind_speed_10m * 10) / 10,
          weatherCode: data.current.weather_code,
          condition: describeWmoCode(data.current.weather_code),
          isDay: data.current.is_day === 1,
        },
        daily: data.daily.time.map((date, idx) => ({
          date,
          tempMaxC: Math.round(data.daily.temperature_2m_max[idx]),
          tempMinC: Math.round(data.daily.temperature_2m_min[idx]),
          precipProbPct: data.daily.precipitation_probability_max[idx] ?? 0,
          weatherCode: data.daily.weather_code[idx],
          condition: describeWmoCode(data.daily.weather_code[idx]),
        })),
        source: 'Open-Meteo Live Forecast API (Asia/Kolkata)',
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? `Failed to fetch live weather: ${err.message}`
            : 'Failed to fetch live weather from Open-Meteo.',
      });
    }
  });

  // 3. Live OpenStreetMap Overpass API for nearby real hotels & restaurants
  app.get('/api/places/overpass', async (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const type = String(req.query.type || 'hotel').toLowerCase();
    const city = String(req.query.city || 'Lucknow');

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: 'Valid lat and lon parameters are required.' });
      return;
    }

    const filterClause =
      type === 'restaurant'
        ? `node["amenity"="restaurant"](around:4500,${lat},${lon});`
        : `node["tourism"~"hotel|guest_house"](around:4500,${lat},${lon});`;

    const query = `[out:json][timeout:12];(${filterClause});out body 25;`;

    try {
      const upstream = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'SmartTourAI/1.0',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(12000),
      });

      if (!upstream.ok) {
        res.status(502).json({
          error: `OpenStreetMap Overpass API returned HTTP ${upstream.status}. Try again shortly.`,
        });
        return;
      }

      const json = (await upstream.json()) as {
        elements?: Array<{
          id: number;
          lat: number;
          lon: number;
          tags?: Record<string, string>;
        }>;
      };

      const seen = new Set<string>();
      const places = (json.elements ?? [])
        .filter((el) => el.tags?.name && el.lat && el.lon)
        .filter((el) => {
          const norm = (el.tags?.name || '').trim().toLowerCase();
          if (seen.has(norm)) return false;
          seen.add(norm);
          return true;
        })
        .slice(0, 12)
        .map((el) => {
          const tags = el.tags ?? {};
          const facilities: string[] = [];
          if (tags.internet_access === 'wlan' || tags.internet_access === 'yes') {
            facilities.push('Wi-Fi');
          }
          if (tags.air_conditioning === 'yes') facilities.push('AC');
          if (tags.wheelchair === 'yes') facilities.push('Wheelchair accessible');
          if (tags.outdoor_seating === 'yes') facilities.push('Outdoor seating');
          if (tags['diet:vegetarian'] === 'yes' || tags['diet:vegetarian'] === 'only') {
            facilities.push('Vegetarian friendly');
          }

          return {
            id: `osm-${el.id}`,
            name: tags.name,
            kind: type === 'restaurant' ? 'Restaurant' : 'Hotel',
            city,
            area: tags['addr:suburb'] || tags['addr:street'] || `${city} Center`,
            lat: el.lat,
            lon: el.lon,
            budgetTier: tags.stars && Number(tags.stars) >= 4 ? 'Premium' : 'Mid-Range',
            cuisineOrType:
              type === 'restaurant'
                ? tags.cuisine?.replace(/;/g, ', ') || 'Local / Multi-cuisine'
                : tags.tourism === 'guest_house'
                  ? 'Guest House'
                  : tags.stars
                    ? `${tags.stars}-Star Hotel`
                    : 'Hotel',
            facilities: facilities.length > 0 ? facilities : ['Public OSM listing'],
            website: tags.website || tags['contact:website'] || '',
            phone: tags.phone || tags['contact:phone'] || undefined,
            source: 'OpenStreetMap / Overpass API (Live)',
            lastUpdated: new Date().toISOString().slice(0, 10),
            verified: false,
            isLiveOsm: true,
          };
        });

      res.json({ places, count: places.length, attribution: '© OpenStreetMap contributors' });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? `Overpass API request failed: ${err.message}`
            : 'Overpass API unavailable.',
      });
    }
  });

  // 4. Gemini AI Personalized Trip Planner
  app.post('/api/trip-plan', async (req: Request, res: Response) => {
    try {
      const {
        startCity,
        destinationCity,
        days,
        travelers,
        budgetInr,
        interests,
        transportMode,
        foodPreference,
        accommodationTier,
        knownDestinations,
      } = req.body ?? {};

      if (!destinationCity || !days || !budgetInr) {
        res.status(400).json({ error: 'Destination city, days, and budget are required.' });
        return;
      }

      const ai = getGeminiClient();

      const prompt = `Create a realistic, well-paced ${days}-day travel itinerary for ${travelers} traveler(s) going from ${startCity || 'Delhi'} to ${destinationCity}, Uttar Pradesh, India.
Total budget target: INR ${budgetInr}.
Interests: ${(interests || []).join(', ') || 'Heritage, Culture, Food'}.
Preferred transportation: ${transportMode || 'Train + local auto/cab'}.
Food preference: ${foodPreference || 'Vegetarian / local cuisine'}.
Accommodation tier: ${accommodationTier || 'Mid-Range'}.

Known verified landmarks in ${destinationCity} you may include with accurate approximate coordinates:
${JSON.stringify(knownDestinations || [])}

Rules:
- Keep totalEstimatedInr close to or under INR ${budgetInr} if feasible; if budget is very tight, optimize honestly with budget hostels/dharamshalas and local transit.
- Do not fabricate fake ratings or fake official promo codes.
- Include realistic Indian travel costs in INR.
- Return clear, practical activities with approximate latitude and longitude around ${destinationCity}.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are SmartTour AI, a senior Uttar Pradesh tourism planner. Produce concise, practical, culturally respectful day-by-day travel itineraries in valid JSON matching the requested schema.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              summary: { type: 'string' },
              budgetBreakdown: {
                type: 'object',
                properties: {
                  accommodationInr: { type: 'number' },
                  foodInr: { type: 'number' },
                  localTransportInr: { type: 'number' },
                  intercityTransportInr: { type: 'number' },
                  entryAndActivitiesInr: { type: 'number' },
                  totalEstimatedInr: { type: 'number' },
                },
                required: [
                  'accommodationInr',
                  'foodInr',
                  'localTransportInr',
                  'intercityTransportInr',
                  'entryAndActivitiesInr',
                  'totalEstimatedInr',
                ],
              },
              itinerary: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    day: { type: 'integer' },
                    title: { type: 'string' },
                    mealSuggestion: { type: 'string' },
                    staySuggestion: { type: 'string' },
                    activities: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          time: { type: 'string' },
                          title: { type: 'string' },
                          location: { type: 'string' },
                          description: { type: 'string' },
                          estimatedCostInr: { type: 'number' },
                          lat: { type: 'number' },
                          lon: { type: 'number' },
                        },
                        required: ['time', 'title', 'location', 'description', 'estimatedCostInr'],
                      },
                    },
                  },
                  required: ['day', 'title', 'activities', 'mealSuggestion', 'staySuggestion'],
                },
              },
              travelTips: { type: 'array', items: { type: 'string' } },
            },
            required: ['title', 'summary', 'budgetBreakdown', 'itinerary', 'travelTips'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Gemini returned an empty itinerary response.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const { status, message } = getGeminiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. SmartTour AI Multi-Agent Conversational Assistant (English / Hindi / Hinglish)
  app.post('/api/assistant', async (req: Request, res: Response) => {
    try {
      const {
        message,
        history,
        activeRole,
        destinations,
        events,
        places,
        ragChunks,
      } = req.body ?? {};

      if (!message || typeof message !== 'string') {
        res.status(400).json({ error: 'A message string is required.' });
        return;
      }

      const ai = getGeminiClient();

      const prompt = `User role: ${activeRole || 'Tourist'}
Recent conversation:
${JSON.stringify((history || []).slice(-6))}

Current user query: "${message}"

Platform Grounding Data (use only facts present here or clearly state general travel knowledge without inventing real-world upcoming ticket dates/prices):
Destinations sample: ${JSON.stringify(
        (destinations || []).slice(0, 14).map((d: Record<string, unknown>) => ({
          id: d.id,
          name: d.name,
          city: d.city,
          category: d.category,
          timings: d.timings,
          entryFeeNote: d.entryFeeNote,
          bestTime: d.bestTime,
        }))
      )}
Events sample: ${JSON.stringify(
        (events || []).slice(0, 10).map((e: Record<string, unknown>) => ({
          id: e.id,
          title: e.title,
          city: e.city,
          dateLabel: e.dateLabel,
          priceInr: e.priceInr,
          dataOrigin: e.dataOrigin,
        }))
      )}
Places sample: ${JSON.stringify(
        (places || []).slice(0, 12).map((p: Record<string, unknown>) => ({
          name: p.name,
          kind: p.kind,
          city: p.city,
          budgetTier: p.budgetTier,
          cuisineOrType: p.cuisineOrType,
        }))
      )}
Retrieved RAG knowledge chunks: ${JSON.stringify(ragChunks || [])}

Instructions:
1. Respond in the same language style as the user (English, Hindi in Devanagari, or Hinglish in Roman script).
2. Select ONLY the specialized agents actually needed from:
   "Tourism Agent", "Trip Planning Agent", "Event Agent", "Budget Agent", "Route Agent", "Hotel Agent", "Restaurant Agent", "RAG Agent", "Booking Support Agent", "Validation Agent".
   Always finish with "Validation Agent" to check grounding & honesty.
3. Never auto-execute bookings, cancellations, or payments. If the user explicitly asks to book or register for an event ticket, populate pendingAction with type "book_event", matching eventId, eventTitle, quantity, estimatedInr, and reason so the user can approve via Human-in-the-Loop confirmation.
4. Keep reply concise, warm, well-structured, and free of markdown hashtag clutter.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are SmartTour AI Assistant, a multi-agent Uttar Pradesh travel orchestrator. Always ground claims in the provided platform records and RAG chunks. Never invent fake real-time availability, fake prices, or fake booking confirmations.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              language: { type: 'string' },
              agentsExecuted: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    agent: { type: 'string' },
                    reason: { type: 'string' },
                    toolUsed: { type: 'string' },
                    status: { type: 'string' },
                  },
                  required: ['agent', 'reason', 'toolUsed', 'status'],
                },
              },
              citations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    title: { type: 'string' },
                    snippet: { type: 'string' },
                  },
                  required: ['label', 'title', 'snippet'],
                },
              },
              suggestedFollowUps: { type: 'array', items: { type: 'string' } },
              hasPendingAction: { type: 'boolean' },
              pendingAction: {
                type: 'object',
                properties: {
                  type: { type: 'string' },
                  eventId: { type: 'string' },
                  eventTitle: { type: 'string' },
                  quantity: { type: 'integer' },
                  estimatedInr: { type: 'number' },
                  reason: { type: 'string' },
                },
              },
            },
            required: [
              'reply',
              'language',
              'agentsExecuted',
              'citations',
              'suggestedFollowUps',
              'hasPendingAction',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Gemini returned an empty assistant response.' });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const { status, message } = getGeminiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. RAG Grounded Synthesis Route
  app.post('/api/rag/query', async (req: Request, res: Response) => {
    try {
      const { question, chunks } = req.body ?? {};
      if (!question || !Array.isArray(chunks)) {
        res.status(400).json({ error: 'question and chunks array are required.' });
        return;
      }

      if (chunks.length === 0) {
        res.json({
          answer:
            'No matching knowledge chunks were found in the indexed documents. Try uploading a document containing this topic or broadening your query.',
          citationsUsed: [],
        });
        return;
      }

      const ai = getGeminiClient();

      const contextText = chunks
        .map(
          (c: { docTitle: string; chunkIndex: number; text: string }, idx: number) =>
            `[${idx + 1}] Source: ${c.docTitle} (chunk ${c.chunkIndex + 1})\n${c.text}`
        )
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Context passages retrieved via hybrid BM25 + TF-IDF Cosine RRF:\n\n${contextText}\n\nQuestion: ${question}\n\nInstructions: Answer strictly using the context passages above. Cite relevant passages inline using [1], [2], etc. If the context does not contain the answer, clearly state that the indexed documents do not specify it.`,
        system_instruction:
          'You are a strict Retrieval-Augmented Generation (RAG) synthesis engine for SmartTour AI. Never fabricate facts beyond the supplied passages.',
        store: false,
      });

      const answer = interaction.output_text?.trim() || 'No response text generated.';
      res.json({
        answer,
        citationsUsed: chunks.map(
          (c: { docTitle: string; chunkIndex: number; rrfScore?: number }, idx: number) => ({
            label: `[${idx + 1}]`,
            docTitle: c.docTitle,
            chunkIndex: c.chunkIndex,
            rrfScore: c.rrfScore ?? 0,
          })
        ),
      });
    } catch (err) {
      const { status, message } = getGeminiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 7. Test-mode Booking Order Creation (Server-side idempotency)
  app.post('/api/bookings/create-order', (req: Request, res: Response) => {
    const { eventId, unitPriceInr, quantity, idempotencyKey } = req.body ?? {};
    if (!eventId || !quantity || quantity < 1) {
      res.status(400).json({ error: 'Valid eventId and quantity are required.' });
      return;
    }

    const key = String(idempotencyKey || `${eventId}-${Date.now()}`);
    const existing = orderStore.get(key);
    if (existing) {
      res.json({ ...existing, deduplicated: true, mode: 'Test Mode (Simulated Razorpay)' });
      return;
    }

    const amountInr = Math.max(0, Number(unitPriceInr || 0) * Number(quantity));
    const orderId = `order_ST_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const order = {
      orderId,
      amountInr,
      eventId: String(eventId),
      quantity: Number(quantity),
      createdAt: new Date().toISOString(),
    };
    orderStore.set(key, order);
    res.json({ ...order, deduplicated: false, mode: 'Test Mode (Simulated Razorpay)' });
  });

  // 8. Test-mode Payment Verification (Server-side HMAC-SHA256)
  app.post('/api/bookings/verify', (req: Request, res: Response) => {
    const { orderId, eventId, quantity } = req.body ?? {};
    if (!orderId) {
      res.status(400).json({ error: 'orderId is required.' });
      return;
    }
    const paymentId = `pay_ST_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const payload = `${orderId}|${paymentId}`;
    const signature = crypto
      .createHmac('sha256', PAYMENT_TEST_SECRET)
      .update(payload)
      .digest('hex');

    const verificationToken = crypto
      .createHash('sha256')
      .update(`${payload}|${eventId}|${quantity}`)
      .digest('hex')
      .slice(0, 16)
      .toUpperCase();

    res.json({
      verified: true,
      orderId,
      paymentId,
      signature,
      verificationToken,
      verifiedAt: new Date().toISOString(),
      mode: 'Test Mode (Simulated Razorpay)',
    });
  });

  // Vite dev middleware OR production static dist serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartTour AI server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start SmartTour AI server:', err);
  process.exit(1);
});
