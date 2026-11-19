/**
 * TubeReverse API & MCP Schema Definitions
 * Shared types for API keys, rate limits, MCP JSON-RPC 2.0 protocol, tools and resources.
 */

export interface ApiKeyRecord {
  keyId: string;
  keyPrefix: string; // e.g. "tr_live_a1b2c3..."
  hashedSecret?: string;
  name: string;
  scope: 'full_access' | 'read_only' | 'mcp_integration';
  createdAt: string;
  lastUsedAt?: string;
  rateLimitPerMinute: number;
  isActive: boolean;
}

export interface ApiUsageLog {
  id: string;
  keyPrefix: string;
  endpoint: string;
  method: string;
  statusCode: number;
  responseTimeMs: number;
  timestamp: string;
  ip?: string;
}

// Model Context Protocol (MCP) JSON-RPC 2.0 Specifications
export interface McpRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, any>;
}

export interface McpRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
}

export interface McpResourceDefinition {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export interface McpPromptDefinition {
  name: string;
  description?: string;
  arguments?: Array<{
    name: string;
    description: string;
    required?: boolean;
  }>;
}

export interface McpServerInfo {
  name: string;
  version: string;
  protocolVersion: string;
  capabilities: {
    tools: { listChanged?: boolean };
    resources: { subscribe?: boolean; listChanged?: boolean };
    prompts: { listChanged?: boolean };
    logging: Record<string, any>;
  };
}
