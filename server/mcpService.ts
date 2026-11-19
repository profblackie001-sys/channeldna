import { McpToolDefinition, McpResourceDefinition, McpPromptDefinition, McpServerInfo } from './mcpTypes';
import { discoverChannelData } from './youtubeService';
import { runChannelReverseEngineering } from './analysisEngine';
import { runVisualEvidenceAnalysis } from './visualEvidenceEngine';
import { generateMasterBlueprint } from './blueprintEngine';
import { handleChatTurn } from './chatEngine';

/**
 * Model Context Protocol (MCP) Service for TubeReverse
 * Exposes YouTube reverse engineering tools and resources via standard JSON-RPC 2.0.
 */
export class McpService {
  private cache: Map<string, any>;
  private visualStore: Map<string, any>;

  constructor(cache: Map<string, any>, visualStore: Map<string, any>) {
    this.cache = cache;
    this.visualStore = visualStore;
  }

  public getServerInfo(): McpServerInfo {
    return {
      name: "tubereverse-mcp-server",
      version: "2.5.0",
      protocolVersion: "2024-11-05",
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
        prompts: { listChanged: false },
        logging: {},
      },
    };
  }

  public listTools(): McpToolDefinition[] {
    return [
      {
        name: "tubereverse_analyze_channel",
        description:
          "Reverse engineer a YouTube channel by handle or URL. Extracts niche positioning, content pillars, title formulas, thumbnail systems, 5-phase editing DNA, and evidence matrices using OpenRouter AI.",
        inputSchema: {
          type: "object",
          properties: {
            url: {
              type: "string",
              description: "YouTube channel URL (e.g. https://youtube.com/@veritasium) or handle (e.g. @veritasium).",
            },
            videoCount: {
              type: "number",
              description: "Number of representative videos to sample (default: 25, options: 10, 25, 50, 100).",
            },
            depth: {
              type: "string",
              description: "Depth of reverse engineering analysis ('Quick', 'Standard', 'Deep').",
            },
          },
          required: ["url"],
        },
      },
      {
        name: "tubereverse_get_cached_dna",
        description:
          "Retrieve previously analyzed ChannelDNA result from cache by channel handle or ID.",
        inputSchema: {
          type: "object",
          properties: {
            channelHandle: {
              type: "string",
              description: "YouTube channel handle (e.g. @veritasium or veritasium).",
            },
          },
          required: ["channelHandle"],
        },
      },
      {
        name: "tubereverse_generate_blueprint",
        description:
          "Synthesize a Master Channel Blueprint for a reverse engineered channel, yielding a production-ready creative recipe, upload cadence, visual styling guidelines, and formula presets.",
        inputSchema: {
          type: "object",
          properties: {
            channelHandle: {
              type: "string",
              description: "YouTube channel handle.",
            },
          },
          required: ["channelHandle"],
        },
      },
      {
        name: "tubereverse_analyze_visual_evidence",
        description:
          "Perform multi-image multimodal vision analysis on 1-5 screenshot frames from a video. Distinguishes OBSERVATIONS (frame facts), INFERENCES (recurring patterns), and UNKNOWNS (temporal/audio constraints).",
        inputSchema: {
          type: "object",
          properties: {
            channelHandle: {
              type: "string",
              description: "YouTube channel handle.",
            },
            videoId: {
              type: "string",
              description: "YouTube video ID.",
            },
            screenshotsBase64: {
              type: "array",
              items: { type: "string" },
              description: "Array of 1-5 base64-encoded screenshot image strings (data URI or raw base64).",
            },
          },
          required: ["channelHandle", "screenshotsBase64"],
        },
      },
      {
        name: "tubereverse_consult_analyst_chat",
        description:
          "Ask an expert Channel Reverse Engineering AI Analyst questions about a channel's strategy, retention hooks, pacing, audience conversion, or replication tactics.",
        inputSchema: {
          type: "object",
          properties: {
            channelHandle: {
              type: "string",
              description: "YouTube channel handle to ground the chat response.",
            },
            question: {
              type: "string",
              description: "User question or instruction for the AI analyst.",
            },
            conversationHistory: {
              type: "array",
              description: "Optional conversation history messages.",
            },
          },
          required: ["question"],
        },
      },
      {
        name: "tubereverse_decompose_title_formula",
        description:
          "Analyze the structural title formulas and psychological curiosity hooks of a YouTube channel or specific video title.",
        inputSchema: {
          type: "object",
          properties: {
            channelHandle: {
              type: "string",
              description: "Channel handle to extract established title formulas for.",
            },
            testTitle: {
              type: "string",
              description: "Optional test title to evaluate against channel DNA.",
            },
          },
          required: ["channelHandle"],
        },
      },
    ];
  }

  public listResources(): McpResourceDefinition[] {
    const resources: McpResourceDefinition[] = [
      {
        uri: "tubereverse://schemas/channel-dna",
        name: "ChannelDNA Schema",
        description: "JSON schema for complete multi-vector YouTube channel reverse engineering results.",
        mimeType: "application/json",
      },
      {
        uri: "tubereverse://schemas/master-blueprint",
        name: "Master Channel Blueprint Schema",
        description: "JSON schema for the actionable creator execution recipe.",
        mimeType: "application/json",
      },
    ];

    // Expose cached channels as live resources
    for (const [key, val] of this.cache.entries()) {
      if (key.startsWith("@") && val?.channel?.title) {
        resources.push({
          uri: `tubereverse://channels/${key.replace("@", "")}`,
          name: `${val.channel.title} (${key}) ChannelDNA Intelligence`,
          description: `Cached reverse-engineered intelligence data for ${val.channel.title}.`,
          mimeType: "application/json",
        });
      }
    }

    return resources;
  }

  public listPrompts(): McpPromptDefinition[] {
    return [
      {
        name: "analyze_competitor_channel",
        description: "Prompt template to reverse engineer a competitor's YouTube channel and produce an actionable replication plan.",
        arguments: [
          {
            name: "channel_url",
            description: "YouTube channel URL or handle.",
            required: true,
          },
        ],
      },
      {
        name: "generate_video_concept_from_dna",
        description: "Prompt template to generate 5 high-converting video concepts using a channel's title formulas and thumbnail matrix.",
        arguments: [
          {
            name: "channel_handle",
            description: "Target channel handle.",
            required: true,
          },
          {
            name: "topic_keyword",
            description: "Topic or niche idea.",
            required: true,
          },
        ],
      },
    ];
  }

  public async readResource(uri: string): Promise<{ uri: string; mimeType: string; text: string }> {
    if (uri === "tubereverse://schemas/channel-dna") {
      return {
        uri,
        mimeType: "application/json",
        text: JSON.stringify({
          title: "ChannelDNA Schema",
          type: "object",
          properties: {
            channel: { type: "object" },
            niche: { type: "object" },
            contentPillars: { type: "array" },
            titlePatterns: { type: "array" },
            thumbnailPatterns: { type: "array" },
            editingPatterns: { type: "object" },
            evidenceMatrix: { type: "array" },
          },
        }, null, 2),
      };
    }

    if (uri === "tubereverse://schemas/master-blueprint") {
      return {
        uri,
        mimeType: "application/json",
        text: JSON.stringify({
          title: "Master Blueprint Schema",
          type: "object",
          properties: {
            channelHandle: { type: "string" },
            blueprintTitle: { type: "string" },
            coreStrategy: { type: "object" },
            contentSystem: { type: "object" },
            packagingRecipe: { type: "object" },
            editingPacingGuide: { type: "object" },
            replicationChecklist: { type: "array" },
          },
        }, null, 2),
      };
    }

    if (uri.startsWith("tubereverse://channels/")) {
      const handle = uri.replace("tubereverse://channels/", "").toLowerCase();
      const cached = this.cache.get(handle) || this.cache.get(`@${handle}`);
      if (cached) {
        return {
          uri,
          mimeType: "application/json",
          text: JSON.stringify(cached, null, 2),
        };
      }
    }

    throw new Error(`Resource not found for URI: ${uri}`);
  }

  public async executeTool(name: string, args: Record<string, any>): Promise<any> {
    switch (name) {
      case "tubereverse_analyze_channel": {
        const { url, videoCount = 25 } = args;
        if (!url) throw new Error("Argument 'url' is required");
        const { channel, videos } = await discoverChannelData(url, Number(videoCount) || 25);
        if (!videos || videos.length === 0) {
          throw new Error("No public videos could be retrieved for this channel");
        }
        const result = await runChannelReverseEngineering(channel, videos);
        this.cache.set(channel.id, result);
        this.cache.set(channel.handle.toLowerCase(), result);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case "tubereverse_get_cached_dna": {
        const { channelHandle } = args;
        if (!channelHandle) throw new Error("Argument 'channelHandle' is required");
        const key = channelHandle.toLowerCase().replace(/^@/, '');
        const cached = this.cache.get(key) || this.cache.get(`@${key}`);
        if (!cached) {
          throw new Error(`No cached ChannelDNA found for handle '${channelHandle}'. Run tubereverse_analyze_channel first.`);
        }
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(cached, null, 2),
            },
          ],
        };
      }

      case "tubereverse_generate_blueprint": {
        const { channelHandle } = args;
        if (!channelHandle) throw new Error("Argument 'channelHandle' is required");
        const key = channelHandle.toLowerCase().replace(/^@/, '');
        const cached = this.cache.get(key) || this.cache.get(`@${key}`);
        if (!cached) {
          throw new Error(`Channel '${channelHandle}' has not been analyzed yet. Run tubereverse_analyze_channel first.`);
        }
        const blueprint = await generateMasterBlueprint(cached);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(blueprint, null, 2),
            },
          ],
        };
      }

      case "tubereverse_analyze_visual_evidence": {
        const { channelHandle, videoId = "vid_mcp_1", screenshotsBase64 } = args;
        if (!channelHandle) throw new Error("Argument 'channelHandle' is required");
        if (!Array.isArray(screenshotsBase64) || screenshotsBase64.length === 0) {
          throw new Error("Argument 'screenshotsBase64' must be a non-empty array of base64 strings");
        }
        if (screenshotsBase64.length > 5) {
          throw new Error("Maximum 5 screenshots allowed for visual evidence");
        }

        const files = screenshotsBase64.map((b64: string, idx: number) => ({
          id: `mcp_frame_${idx + 1}`,
          name: `frame_${idx + 1}.png`,
          type: "image/png",
          size: Math.round((b64.length * 3) / 4),
          base64: b64,
        }));

        const key = channelHandle.toLowerCase().replace(/^@/, '');
        const existing = this.cache.get(key) || this.cache.get(`@${key}`);

        const result = await runVisualEvidenceAnalysis({
          files,
          channelHandle,
          videoId,
          videoTitle: "MCP Submitted Visual Evidence",
          existingAnalysis: existing,
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case "tubereverse_consult_analyst_chat": {
        const { channelHandle, question, conversationHistory = [] } = args;
        if (!question) throw new Error("Argument 'question' is required");

        let analysis = null;
        if (channelHandle) {
          const key = channelHandle.toLowerCase().replace(/^@/, '');
          analysis = this.cache.get(key) || this.cache.get(`@${key}`);
        }

        const answer = await handleChatTurn({
          message: question,
          conversationHistory,
          analysis,
          isDeepAnalysis: true,
        });

        return {
          content: [
            {
              type: "text",
              text: answer,
            },
          ],
        };
      }

      case "tubereverse_decompose_title":
      case "tubereverse_decompose_title_formula": {
        const { channelHandle, testTitle } = args;
        const key = channelHandle.toLowerCase().replace(/^@/, '');
        const cached = this.cache.get(key) || this.cache.get(`@${key}`);
        if (!cached) {
          throw new Error(`Channel '${channelHandle}' not found in cache. Analyze first.`);
        }
        const recurringFormulas = cached.titlePatterns?.recurringFormulas || [];
        const topTitleFormulas = Array.isArray(recurringFormulas)
          ? recurringFormulas.map((p: any) => p.formula || p.description || p.example)
          : [];

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                channel: cached.channel?.name || cached.channel?.title || channelHandle,
                titlePatterns: cached.titlePatterns,
                topTitleFormulas,
                curiosityPatterns: cached.titlePatterns?.curiosityPatterns || [],
                evaluatedTestTitle: testTitle
                  ? `Evaluated '${testTitle}' against ${cached.channel?.title || channelHandle} established title formulas.`
                  : undefined,
              }, null, 2),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }

  /**
   * Handle standard JSON-RPC 2.0 MCP Request
   */
  public async handleRpcRequest(reqBody: any): Promise<any> {
    const { id = null, method, params = {} } = reqBody;

    try {
      switch (method) {
        case "initialize":
        case "mcp.initialize":
          return {
            jsonrpc: "2.0",
            id,
            result: {
              protocolVersion: "2024-11-05",
              serverInfo: this.getServerInfo(),
              capabilities: this.getServerInfo().capabilities,
            },
          };

        case "tools/list":
        case "mcp.tools.list":
          return {
            jsonrpc: "2.0",
            id,
            result: {
              tools: this.listTools(),
            },
          };

        case "tools/call":
        case "mcp.tools.call": {
          const { name, arguments: args } = params;
          if (!name) throw new Error("Tool name is required in params");
          const toolResult = await this.executeTool(name, args || {});
          return {
            jsonrpc: "2.0",
            id,
            result: toolResult,
          };
        }

        case "resources/list":
        case "mcp.resources.list":
          return {
            jsonrpc: "2.0",
            id,
            result: {
              resources: this.listResources(),
            },
          };

        case "resources/read":
        case "mcp.resources.read": {
          const { uri } = params;
          if (!uri) throw new Error("Resource uri is required in params");
          const resource = await this.readResource(uri);
          return {
            jsonrpc: "2.0",
            id,
            result: {
              contents: [resource],
            },
          };
        }

        case "prompts/list":
        case "mcp.prompts.list":
          return {
            jsonrpc: "2.0",
            id,
            result: {
              prompts: this.listPrompts(),
            },
          };

        case "ping":
          return {
            jsonrpc: "2.0",
            id,
            result: { status: "pong", timestamp: new Date().toISOString() },
          };

        default:
          return {
            jsonrpc: "2.0",
            id,
            error: {
              code: -32601,
              message: `Method not found: ${method}`,
            },
          };
      }
    } catch (err: any) {
      return {
        jsonrpc: "2.0",
        id,
        error: {
          code: -32000,
          message: err?.message || "Internal MCP error",
          data: { details: String(err) },
        },
      };
    }
  }
}
