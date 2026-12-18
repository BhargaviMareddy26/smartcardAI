import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CARDS_DATABASE } from './src/data/cardsDatabase.ts';
import {
  AdvisorServiceError,
  runRuleBasedAdvisor,
  runSmartCardAdvisor,
  streamSmartCardAdvisor,
} from './src/server/recommendationEngine.ts';
import type { AdvisorHistoryTurn, LanguageCode } from './src/types/card.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  // Health & engine availability status (never exposes secrets)
  app.get('/api/health', (_req, res) => {
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      status: 'ok',
      aiConfigured: hasGeminiKey,
      fallbackAvailable: true,
      totalCards: CARDS_DATABASE.length,
    });
  });

  // Structured Card Database endpoint
  app.get('/api/cards', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const cards = category
      ? CARDS_DATABASE.filter((c) => c.category === category)
      : CARDS_DATABASE;
    res.json({ cards });
  });

  // AI Card Advisor Chat & Recommendation endpoint
  app.post('/api/advisor/chat', async (req, res) => {
    try {
      const body = req.body ?? {};
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      if (!message) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const language: LanguageCode = body.language === 'te' ? 'te' : 'en';
      const history: AdvisorHistoryTurn[] = Array.isArray(body.history)
        ? body.history
            .filter(
              (h: unknown): h is AdvisorHistoryTurn =>
                typeof h === 'object' &&
                h !== null &&
                ((h as { role?: string }).role === 'user' ||
                  (h as { role?: string }).role === 'assistant') &&
                typeof (h as { content?: unknown }).content === 'string'
            )
            .map((h: AdvisorHistoryTurn) => ({
              role: h.role,
              content: h.content,
              recommendedCards: Array.isArray(h.recommendedCards)
                ? h.recommendedCards
                    .filter(
                      (c): c is { rank: number; cardId: string; cardName: string } =>
                        typeof c === 'object' &&
                        c !== null &&
                        typeof (c as { cardId?: unknown }).cardId === 'string' &&
                        typeof (c as { cardName?: unknown }).cardName === 'string' &&
                        typeof (c as { rank?: unknown }).rank === 'number'
                    )
                    .slice(0, 3)
                : undefined,
            }))
            .slice(-12)
        : [];

      const previousProfile =
        typeof body.previousProfile === 'object' && body.previousProfile !== null
          ? body.previousProfile
          : undefined;

      const profileOverride =
        typeof body.profileOverride === 'object' && body.profileOverride !== null
          ? body.profileOverride
          : undefined;

      const excludeCardIds = Array.isArray(body.excludeCardIds)
        ? body.excludeCardIds.filter((id: unknown): id is string => typeof id === 'string')
        : [];

      const focusedCardId =
        typeof body.focusedCardId === 'string' && body.focusedCardId.trim()
          ? body.focusedCardId.trim()
          : undefined;

      const forceFallback = body.forceFallback === true;
      const useStream = body.stream === true && !forceFallback;

      if (useStream) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        let clientClosed = false;
        res.on('close', () => {
          if (!res.writableEnded) {
            clientClosed = true;
          }
        });

        const sendEvent = (event: string, data: unknown) => {
          if (clientClosed || res.writableEnded) return;
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        try {
          await streamSmartCardAdvisor(
            {
              message,
              language,
              history,
              previousProfile,
              profileOverride,
              excludeCardIds,
              focusedCardId,
            },
            {
              onInitial: (initialTurn) => sendEvent('initial', initialTurn),
              onDelta: (textChunk) => sendEvent('delta', { text: textChunk }),
              onDone: (finalTurn) => {
                sendEvent('done', finalTurn);
                if (!res.writableEnded) res.end();
              },
            }
          );
        } catch (streamErr) {
          if (streamErr instanceof AdvisorServiceError) {
            sendEvent('error', {
              error: streamErr.message,
              errorCode: streamErr.errorCode,
              fallbackAvailable: streamErr.fallbackAvailable,
            });
          } else {
            console.error('Advisor SSE stream error:', streamErr);
            sendEvent('error', {
              error: 'Unable to process recommendation request.',
              errorCode: 'INTERNAL_ERROR',
              fallbackAvailable: true,
            });
          }
          if (!res.writableEnded) res.end();
        }
        return;
      }

      const result = forceFallback
        ? runRuleBasedAdvisor({
            message,
            language,
            history,
            previousProfile,
            profileOverride,
            excludeCardIds,
            focusedCardId,
          })
        : await runSmartCardAdvisor({
            message,
            language,
            history,
            previousProfile,
            profileOverride,
            excludeCardIds,
            focusedCardId,
          });

      res.json(result);
    } catch (error) {
      if (error instanceof AdvisorServiceError) {
        res.status(error.httpStatus).json({
          error: error.message,
          errorCode: error.errorCode,
          fallbackAvailable: error.fallbackAvailable,
        });
        return;
      }
      console.error('Advisor endpoint error:', error);
      res.status(500).json({
        error: 'Unable to process recommendation request.',
        errorCode: 'INTERNAL_ERROR',
        fallbackAvailable: true,
      });
    }
  });

  const HOST = '0.0.0.0';
  const distDir = path.resolve(__dirname, 'dist');
  const isDevMode =
    process.env.npm_lifecycle_event === 'dev' ||
    (process.env.NODE_ENV === 'development' && process.env.npm_lifecycle_event !== 'start');
  const useStaticDist = !isDevMode && fs.existsSync(distDir);

  if (useStaticDist) {
    app.use(express.static(distDir));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else if (isDevMode) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`SmartCard AI server running on http://${HOST}:${PORT}`);
  });
}

startServer();
