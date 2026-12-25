import express from 'express';
import { McpService } from './mcpService';
import { apiKeyManager, requireApiKey } from './apiKeyAuth';
import { ChannelAnalysisResult } from '../src/types';
import { discoverChannelData, validateChannelInput } from './youtubeService';
import { runChannelReverseEngineering } from './analysisEngine';
import { runVisualEvidenceAnalysis } from './visualEvidenceEngine';
import { generateMasterBlueprint } from './blueprintEngine';
import { handleChatTurn } from './chatEngine';
import { XKiroProvider } from './ai/xkiroProvider';
import { requireFirebaseAuth, verifyBearerIdToken } from './authMiddleware';
import {
  getUserSubscription,
  checkAndConsumeCredit,
  refundCredit,
  acquireAnalysisLock,
  releaseAnalysisLock,
} from './billingEngine';

/**
 * Creates the Phase 5 REST API & Model Context Protocol (MCP) Router
 */
export function createPhase5ApiRouter(
  memoryCache: Map<string, ChannelAnalysisResult>,
  visualEvidenceStore: Map<string, any>
) {
  const router = express.Router();
  const mcpService = new McpService(memoryCache, visualEvidenceStore);

  // ==========================================
  // 1. OPENAPI 3.1 & SERVICE METADATA
  // ==========================================
  router.get('/openapi.json', (req, res) => {
    res.json({
      openapi: '3.1.0',
      info: {
        title: 'TubeReverse ChannelDNA REST & MCP Integration API',
        version: '2.5.0',
        description:
          'High-performance YouTube reverse engineering API and Model Context Protocol (MCP) server powered by OpenRouter AI. Deconstructs creator niches, title formulas, thumbnail design systems, 5-phase editing DNA, visual evidence, and Master Blueprints.',
        contact: {
          name: 'TubeReverse Studio API Support',
        },
      },
      servers: [
        {
          url: '/api/v1',
          description: 'TubeReverse Live Engine API',
        },
      ],
      components: {
        securitySchemes: {
          BearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'API_KEY (tr_live_...)',
          },
          ApiKeyHeader: {
            type: 'apiKey',
            in: 'header',
            name: 'x-api-key',
          },
        },
      },
      security: [{ BearerAuth: [] }, { ApiKeyHeader: [] }],
      paths: {
        '/channels/analyze': {
          post: {
            summary: 'Reverse engineer a YouTube channel',
            description: 'Extracts comprehensive multi-vector ChannelDNA from 10-100 public videos.',
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['url'],
                    properties: {
                      url: { type: 'string', example: 'https://youtube.com/@veritasium' },
                      videoCount: { type: 'number', default: 25 },
                      depth: { type: 'string', enum: ['Quick', 'Standard', 'Deep'], default: 'Standard' },
                    },
                  },
                },
              },
            },
            responses: {
              '200': { description: 'Complete ChannelDNA Analysis' },
              '400': { description: 'Invalid channel URL or parameters' },
            },
          },
        },
        '/channels/{handle}': {
          get: {
            summary: 'Get cached channel reverse engineering intelligence',
            parameters: [
              {
                name: 'handle',
                in: 'path',
                required: true,
                schema: { type: 'string', example: 'veritasium' },
              },
            ],
            responses: {
              '200': { description: 'Cached Channel Analysis' },
              '404': { description: 'Channel not yet analyzed' },
            },
          },
        },
        '/blueprints/generate': {
          post: {
            summary: 'Generate Master Channel Blueprint',
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['channelHandle'],
                    properties: {
                      channelHandle: { type: 'string', example: '@veritasium' },
                    },
                  },
                },
              },
            },
          },
        },
        '/visual-evidence/analyze': {
          post: {
            summary: 'Run multimodal vision analysis on 1-5 video screenshot frames',
          },
        },
        '/mcp': {
          post: {
            summary: 'Model Context Protocol (MCP) JSON-RPC 2.0 Endpoint',
            description: 'Direct interface for external AI assistants (Claude Desktop, Cursor, Custom Agents).',
          },
        },
      },
    });
  });

  // Server Info / Health
  router.get('/info', (req, res) => {
    res.json({
      service: 'TubeReverse API & MCP Gateway',
      version: '2.5.0',
      status: 'operational',
      mcpVersion: '2024-11-05',
      endpoints: {
        restBase: '/api/v1',
        mcpJsonRpc: '/api/v1/mcp',
        mcpSse: '/api/v1/mcp/sse',
        docs: '/api/v1/openapi.json',
      },
      availableTools: mcpService.listTools().map(t => t.name),
    });
  });

  // ==========================================
  // 2. API KEY MANAGEMENT ENDPOINTS (Creator / Pro Only, Owner-Scoped)
  // ==========================================
  const requirePaidApiTier = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const email = req.firebaseUser!.email;
    const sub = getUserSubscription(email);
    if (sub.tier === 'free') {
      return res.status(402).json({
        error: 'Model Context Protocol (MCP) & REST API keys require a Creator ($7.99/mo) or Pro ($14.99/mo) plan.',
        requiresUpgrade: true,
        requiredTier: 'creator',
        currentTier: sub.tier,
      });
    }
    return next();
  };

  router.get('/keys', requireFirebaseAuth, requirePaidApiTier, (req, res) => {
    const email = req.firebaseUser!.email;
    res.json({
      keys: apiKeyManager.listKeys(email),
      usageLogs: apiKeyManager.getUsageLogs(email).slice(0, 30),
    });
  });

  router.post('/keys', requireFirebaseAuth, requirePaidApiTier, (req, res) => {
    const email = req.firebaseUser!.email;
    const { name = 'External AI Agent Key', scope = 'full_access', rateLimitPerMinute = 60 } = req.body;
    const { apiKey, record } = apiKeyManager.generateNewKey(name, scope, rateLimitPerMinute, email);
    res.status(201).json({
      success: true,
      apiKey, // Shown ONCE on creation
      record,
      message: 'Store this API Key securely. It will not be shown again in plain text.',
    });
  });

  router.delete('/keys/:keyId', requireFirebaseAuth, requirePaidApiTier, (req, res) => {
    const deleted = apiKeyManager.deleteKey(req.params.keyId, req.firebaseUser!.email);
    res.json({ success: deleted });
  });

  router.patch('/keys/:keyId/revoke', requireFirebaseAuth, requirePaidApiTier, (req, res) => {
    const revoked = apiKeyManager.revokeKey(req.params.keyId, req.firebaseUser!.email);
    res.json({ success: revoked });
  });

  // ==========================================
  // 3. SECURED REST V1 ENDPOINTS (External AI & Developers)
  // ==========================================

  /**
   * POST /api/v1/channels/analyze
   */
  router.post('/channels/analyze', requireApiKey(), async (req, res) => {
    const ownerEmail: string = (req as any).apiKeyOwnerEmail;
    let creditReserved = false;
    let lockAcquired = false;

    try {
      const { url, videoCount = 25, depth = 'Standard' } = req.body;
      const channelInput = validateChannelInput(url);
      if (!channelInput.ok) {
        return res.status(400).json({ error: channelInput.error });
      }

      const sub = getUserSubscription(ownerEmail);
      const requestedVideos = Number(videoCount) || 25;

      if (requestedVideos > 100 && sub.tier !== 'pro') {
        return res.status(402).json({
          error: '200-video sampling requires the Pro plan ($14.99/mo).',
          requiresUpgrade: true,
          requiredTier: 'pro',
          currentTier: sub.tier,
        });
      }

      if (requestedVideos > 25 && sub.tier === 'free') {
        return res.status(402).json({
          error: '100-video sampling requires the Creator ($7.99/mo) or Pro ($14.99/mo) plan.',
          requiresUpgrade: true,
          requiredTier: 'creator',
          currentTier: sub.tier,
        });
      }

      if (depth === 'Deep' && sub.tier === 'free') {
        return res.status(402).json({
          error: 'Deep AI reasoning requires the Creator ($7.99/mo) or Pro ($14.99/mo) plan.',
          requiresUpgrade: true,
          requiredTier: 'creator',
          currentTier: sub.tier,
        });
      }

      if (!acquireAnalysisLock(ownerEmail)) {
        return res.status(429).json({
          error: 'An analysis is already in progress for this account. Please wait for it to finish.',
        });
      }
      lockAcquired = true;

      const creditCheck = checkAndConsumeCredit('analysis', ownerEmail, 1);
      if (!creditCheck.allowed) {
        return res.status(402).json({
          error: creditCheck.reason || 'Monthly channel analysis limit reached.',
          requiresUpgrade: true,
          remaining: 0,
          currentTier: creditCheck.tier,
        });
      }
      creditReserved = true;

      const { channel, videos } = await discoverChannelData(url, requestedVideos);
      if (!videos || videos.length === 0) {
        refundCredit('analysis', ownerEmail, 1);
        creditReserved = false;
        return res.status(404).json({ error: 'No public videos could be collected for this channel.' });
      }

      const analysisResult = await runChannelReverseEngineering(channel, videos, { depth });
      memoryCache.set(channel.id, analysisResult);
      memoryCache.set(channel.handle.toLowerCase(), analysisResult);

      return res.json({
        success: true,
        data: analysisResult,
      });
    } catch (err: any) {
      if (creditReserved) {
        refundCredit('analysis', ownerEmail, 1);
      }
      return res.status(500).json({
        error: 'Failed to analyze channel',
        details: err?.message || String(err),
      });
    } finally {
      if (lockAcquired) {
        releaseAnalysisLock(ownerEmail);
      }
    }
  });

  /**
   * GET /api/v1/channels/:handle
   */
  router.get('/channels/:handle', requireApiKey(), (req, res) => {
    const raw = req.params.handle.toLowerCase().replace(/^@/, '');
    const cached = memoryCache.get(raw) || memoryCache.get(`@${raw}`);
    if (!cached) {
      return res.status(404).json({
        error: 'Not found',
        message: `Channel '@${raw}' has not been analyzed yet. Use POST /api/v1/channels/analyze first.`,
      });
    }
    return res.json({ success: true, data: cached });
  });

  /**
   * POST /api/v1/blueprints/generate
   */
  router.post('/blueprints/generate', requireApiKey(), async (req, res) => {
    try {
      const { channelHandle } = req.body;
      if (!channelHandle) {
        return res.status(400).json({ error: 'channelHandle is required' });
      }
      const raw = channelHandle.toLowerCase().replace(/^@/, '');
      const cached = memoryCache.get(raw) || memoryCache.get(`@${raw}`);
      if (!cached) {
        return res.status(404).json({ error: `Channel '@${raw}' not found in cache. Analyze it first.` });
      }

      const blueprint = await generateMasterBlueprint(cached);
      return res.json({ success: true, data: blueprint });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to generate blueprint', details: err?.message });
    }
  });

  /**
   * POST /api/v1/visual-evidence/analyze
   */
  router.post('/visual-evidence/analyze', requireApiKey(), async (req, res) => {
    try {
      const { files, channelHandle, videoId = 'vid_api_1', videoTitle } = req.body;
      if (!files || !Array.isArray(files) || files.length === 0) {
        return res.status(400).json({ error: 'At least 1 screenshot is required' });
      }
      if (files.length > 5) {
        return res.status(400).json({ error: 'Maximum 5 screenshots allowed' });
      }

      const raw = channelHandle ? channelHandle.toLowerCase().replace(/^@/, '') : '';
      const existing = raw ? memoryCache.get(raw) || memoryCache.get(`@${raw}`) : null;

      const result = await runVisualEvidenceAnalysis({
        files,
        channelHandle,
        videoId,
        videoTitle: videoTitle || 'API Submitted Evidence',
        existingAnalysis: existing,
      });

      return res.json({ success: true, data: result });
    } catch (err: any) {
      return res.status(500).json({ error: 'Visual analysis failed', details: err?.message });
    }
  });

  /**
   * POST /api/v1/chat
   * Ask Analyst Chat Turn
   */
  router.post('/chat', requireApiKey(), async (req, res) => {
    try {
      const { message, channelHandle, conversationHistory = [] } = req.body;
      if (!message) {
        return res.status(400).json({ error: 'message is required' });
      }

      let analysis = null;
      if (channelHandle) {
        const raw = channelHandle.toLowerCase().replace(/^@/, '');
        analysis = memoryCache.get(raw) || memoryCache.get(`@${raw}`);
      }

      const response = await handleChatTurn({
        message,
        conversationHistory,
        analysis,
        isDeepAnalysis: true,
      });

      return res.json({
        success: true,
        reply: response,
      });
    } catch (err: any) {
      return res.status(500).json({ error: 'Chat failed', details: err?.message });
    }
  });

  // ==========================================
  // 4. MODEL CONTEXT PROTOCOL (MCP) JSON-RPC 2.0 & SSE
  // ==========================================

  // Map of active SSE client connections for MCP
  const sseSessions = new Map<string, express.Response>();

  const authenticateMcpRequest = async (req: express.Request): Promise<boolean> => {
    const authHeader = req.headers['authorization'] || req.headers['x-api-key'] || req.query.api_key;
    if (!authHeader) return false;
    const raw = String(authHeader).replace(/^Bearer\s+/i, '').trim();
    if (!raw) return false;
    // Only server-issued API keys (validated by hash + subscription) or verified
    // Firebase ID tokens are accepted. Token prefixes alone prove nothing.
    if (apiKeyManager.validateKey(raw).valid) return true;
    const firebaseUser = await verifyBearerIdToken(
      typeof req.headers['authorization'] === 'string' ? req.headers['authorization'] : `Bearer ${raw}`
    ).catch(() => null);
    return Boolean(firebaseUser);
  };

  /**
   * Helper to handle SSE connection initialization
   */
  const handleSseConnection = (req: express.Request, res: express.Response) => {
    const sessionId = `mcp_session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.flushHeaders?.();

    sseSessions.set(sessionId, res);

    // Send initial endpoint event with sessionId
    res.write(`event: endpoint\ndata: /api/v1/mcp?sessionId=${sessionId}\n\n`);

    // Keep-alive heartbeat every 15s
    const interval = setInterval(() => {
      try {
        res.write(`event: ping\ndata: {"timestamp":"${new Date().toISOString()}"}\n\n`);
      } catch (e) {
        clearInterval(interval);
      }
    }, 15000);

    req.on('close', () => {
      clearInterval(interval);
      sseSessions.delete(sessionId);
    });
  };

  /**
   * GET /api/v1/mcp & /mcp
   * Handles SSE connection or returns discovery info depending on headers
   */
  router.get(['/mcp', '/mcp/sse'], async (req, res) => {
    const acceptHeader = req.headers['accept'] || '';
    const wantsSse = acceptHeader.includes('text/event-stream') || req.query.transport === 'sse' || req.path.endsWith('/sse');
    if (wantsSse && !(await authenticateMcpRequest(req))) {
      return res.status(401).json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32001, message: 'Authentication required. Provide a valid API key or sign in.' },
      });
    }
    if (acceptHeader.includes('text/event-stream') || req.query.transport === 'sse' || req.path.endsWith('/sse')) {
      return handleSseConnection(req, res);
    }

    // Default to initiating SSE connection for MCP clients (like Claude / Cursor)
    // or return server metadata if explicitly asking for JSON
    if (acceptHeader.includes('application/json')) {
      return res.json({
        server: mcpService.getServerInfo(),
        tools: mcpService.listTools(),
        resources: mcpService.listResources(),
        prompts: mcpService.listPrompts(),
        transport: 'sse',
        endpoint: '/api/v1/mcp/sse',
      });
    }

    return handleSseConnection(req, res);
  });

  /**
   * POST /api/v1/mcp & /mcp
   * Standard JSON-RPC 2.0 MCP Endpoint supporting both Direct HTTP & SSE Session routing
   */
  router.post(['/mcp', '/mcp/sse'], async (req, res) => {
    if (!(await authenticateMcpRequest(req))) {
      return res.status(401).json({
        jsonrpc: '2.0',
        id: req.body?.id || null,
        error: { code: -32001, message: 'Authentication required. Provide a valid API key or sign in.' },
      });
    }

    const sessionId = (req.query.sessionId as string) || (req.body?.sessionId as string);
    const rpcResponse = await mcpService.handleRpcRequest(req.body);

    // If an SSE session is active for this client, push response over SSE stream too
    if (sessionId && sseSessions.has(sessionId)) {
      const sseRes = sseSessions.get(sessionId);
      try {
        sseRes?.write(`event: message\ndata: ${JSON.stringify(rpcResponse)}\n\n`);
      } catch (e) {
        console.error('[MCP SSE Push Error]:', e);
      }
    }

    // Always respond to POST request
    return res.status(200).json(rpcResponse);
  });

  /**
   * GET /api/v1/mcp/tools
   * Quick inspector for available MCP tools
   */
  router.get('/mcp/tools', (req, res) => {
    res.json({
      server: mcpService.getServerInfo(),
      tools: mcpService.listTools(),
      resources: mcpService.listResources(),
      prompts: mcpService.listPrompts(),
    });
  });

  // ==========================================
  // 5. xKIRO BACKEND DISCOVERY & CONNECTION (Phase 5.1A)
  // ==========================================

  /**
   * GET /api/v1/xkiro/status
   * Safe status check of xKiro backend connectivity and model catalog
   */
  router.get('/xkiro/status', async (req, res) => {
    try {
      const xkiro = new XKiroProvider();
      const status = await xkiro.testConnectivity();
      return res.json(status);
    } catch (err: any) {
      return res.status(500).json({
        configured: Boolean(process.env.XKIRO_API_KEY || process.env.X_KIRO_API_KEY),
        connected: false,
        provider: 'xkiro',
        error: err?.message || String(err),
        timestamp: new Date().toISOString(),
      });
    }
  });

  /**
   * GET /api/v1/xkiro/models
   * Inspects dynamically available model catalog and filters vision-capable models
   */
  router.get('/xkiro/models', async (req, res) => {
    try {
      const xkiro = new XKiroProvider();
      if (!xkiro.isConfigured()) {
        return res.status(400).json({
          error: 'xKiro is not configured. Set XKIRO_API_KEY in environment variables.',
        });
      }
      const models = await xkiro.fetchAvailableModels(true);
      const visionModels = models.filter((m) => m.vision);

      return res.json({
        success: true,
        total: models.length,
        visionCount: visionModels.length,
        visionModels: visionModels.map((m) => m.id),
        models,
      });
    } catch (err: any) {
      return res.status(500).json({
        error: 'Failed to retrieve xKiro models',
        details: err?.message || String(err),
      });
    }
  });

  /**
   * POST /api/v1/xkiro/test-connection
   * Performs an authenticated connectivity and model catalog verification
   */
  router.post('/xkiro/test-connection', async (req, res) => {
    try {
      const xkiro = new XKiroProvider();
      const result = await xkiro.testConnectivity();
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({
        error: 'Connection test failed',
        details: err?.message || String(err),
      });
    }
  });

  return router;
}
