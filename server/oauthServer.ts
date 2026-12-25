import express, { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { DurableMap } from './durableStore';

interface RegisteredClient {
  client_id: string;
  /** SHA-256 of the client secret; the raw secret is only returned once
   *  at registration and is never stored. */
  client_secret_hash?: string;
  client_name?: string;
  redirect_uris: string[];
  grant_types: string[];
  response_types: string[];
  token_endpoint_auth_method: string;
  created_at: number;
}

interface AuthCodeRecord {
  code: string;
  client_id: string;
  redirect_uri: string;
  code_challenge?: string;
  code_challenge_method?: string;
  scope?: string;
  expires_at: number;
}

// Registry of dynamic clients and auth codes. Write-through durable when
// Firestore persistence is configured. NOTE: persisting these records does
// not enable OAuth token issuance - authorize/token still fail closed until
// the flow is bound to an authenticated ChannelDNA user (Phase 1 security).
const registeredClients = new DurableMap<RegisteredClient>('server_oauth_clients', {
  // Seeded default client stays local-only; never written to Firestore.
  excludeKeys: new Set(['claude_default']),
});
const authCodes = new DurableMap<AuthCodeRecord>('server_oauth_codes');

// Pre-populate standard Claude and Cursor default clients
registeredClients.setLocalOnly('claude_default', {
  client_id: 'claude_default',
  client_name: 'Claude.ai Custom Connector',
  redirect_uris: ['https://claude.ai/api/auth/callback', 'https://claude.ai/oauth/callback'],
  grant_types: ['authorization_code', 'refresh_token', 'client_credentials'],
  response_types: ['code'],
  token_endpoint_auth_method: 'none',
  created_at: Date.now(),
});

/**
 * Returns base URL from request host and proto headers
 */
function getBaseUrl(req: Request): string {
  const forwardedProto = req.headers['x-forwarded-proto'] as string;
  const proto = forwardedProto ? forwardedProto.split(',')[0].trim() : req.protocol;
  const host = req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

export function createOAuthRouter(): Router {
  const router = Router();

  // =========================================================================
  // 1. DISCOVERY & METADATA (RFC 8414 & RFC 9728)
  // =========================================================================

  /**
   * GET /.well-known/oauth-authorization-server
   * RFC 8414 Authorization Server Metadata for Claude.ai and OAuth Clients
   */
  const handleAuthServerMetadata = (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');

    return res.json({
      issuer: baseUrl,
      authorization_endpoint: `${baseUrl}/oauth/authorize`,
      token_endpoint: `${baseUrl}/oauth/token`,
      registration_endpoint: `${baseUrl}/oauth/register`,
      userinfo_endpoint: `${baseUrl}/oauth/userinfo`,
      jwks_uri: `${baseUrl}/oauth/jwks`,
      response_types_supported: ['code'],
      response_modes_supported: ['query', 'fragment'],
      grant_types_supported: ['authorization_code', 'refresh_token', 'client_credentials'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
      token_endpoint_auth_signing_alg_values_supported: ['RS256', 'HS256'],
      code_challenge_methods_supported: ['S256', 'plain'],
      scopes_supported: ['mcp:tools', 'mcp:resources', 'mcp:prompts', 'openid', 'profile', 'email', 'offline_access'],
      service_documentation: `${baseUrl}/api/v1/docs`,
      ui_locales_supported: ['en'],
    });
  };

  router.get('/.well-known/oauth-authorization-server', handleAuthServerMetadata);
  router.get('/.well-known/openid-configuration', handleAuthServerMetadata);

  /**
   * GET /.well-known/oauth-protected-resource
   * RFC 9728 Protected Resource Metadata for Model Context Protocol
   */
  const handleProtectedResourceMetadata = (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');

    return res.json({
      resource: `${baseUrl}/api/mcp`,
      authorization_servers: [baseUrl],
      scopes_supported: ['mcp:tools', 'mcp:resources', 'mcp:prompts'],
      bearer_methods_supported: ['header'],
      resource_name: 'ChannelDNA Reverse Engineering MCP Server',
      resource_documentation: `${baseUrl}/api/v1/docs`,
    });
  };

  router.get('/.well-known/oauth-protected-resource', handleProtectedResourceMetadata);
  router.get('/.well-known/oauth-protected-resource/api/mcp', handleProtectedResourceMetadata);
  router.get('/.well-known/oauth-protected-resource/api/v1/mcp', handleProtectedResourceMetadata);

  // =========================================================================
  // 2. DYNAMIC CLIENT REGISTRATION (RFC 7591)
  // Claude.ai uses this to auto-register its client with the MCP server
  // =========================================================================

  const handleDynamicClientRegistration = (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const body = req.body || {};
    const clientId = `claude_client_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const clientSecret = `sec_${crypto.randomBytes(16).toString('hex')}`;

    const clientRecord: RegisteredClient = {
      client_id: clientId,
      client_secret_hash: crypto.createHash('sha256').update(clientSecret).digest('hex'),
      client_name: body.client_name || 'Claude Connector Client',
      redirect_uris: Array.isArray(body.redirect_uris) ? body.redirect_uris : [body.redirect_uri || 'https://claude.ai/api/auth/callback'],
      grant_types: Array.isArray(body.grant_types) ? body.grant_types : ['authorization_code', 'refresh_token', 'client_credentials'],
      response_types: Array.isArray(body.response_types) ? body.response_types : ['code'],
      token_endpoint_auth_method: body.token_endpoint_auth_method || 'none',
      created_at: Date.now(),
    };

    registeredClients.set(clientId, clientRecord);

    return res.status(201).json({
      client_id: clientId,
      client_secret: clientSecret,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_secret_expires_at: 0,
      client_name: clientRecord.client_name,
      redirect_uris: clientRecord.redirect_uris,
      grant_types: clientRecord.grant_types,
      response_types: clientRecord.response_types,
      token_endpoint_auth_method: clientRecord.token_endpoint_auth_method,
      scope: 'mcp:tools mcp:resources mcp:prompts',
    });
  };

  router.post('/oauth/register', handleDynamicClientRegistration);
  router.post('/register', handleDynamicClientRegistration);
  router.post('/api/oauth/register', handleDynamicClientRegistration);

  // =========================================================================
  // 3. OAUTH AUTHORIZATION ENDPOINT (RFC 6749 & RFC 7636 PKCE)
  // =========================================================================

  // Phase 1 security: OAuth is not yet bound to an authenticated ChannelDNA
  // user session, so fail closed instead of issuing unbound VIP tokens.
  // MCP access remains available with a validated API key or Firebase ID token.
  router.get(['/oauth/authorize', '/api/oauth/authorize'], (req: Request, res: Response) => {
    const { client_id, redirect_uri, response_type = 'code' } = req.query as Record<string, string>;
    if (response_type !== 'code') {
      return res.status(400).json({ error: 'unsupported_response_type' });
    }
    const client = client_id ? registeredClients.get(client_id) : undefined;
    if (!client) {
      return res.status(400).json({ error: 'invalid_client' });
    }
    if (redirect_uri && !client.redirect_uris.includes(redirect_uri)) {
      return res.status(400).json({ error: 'invalid_redirect_uri' });
    }
    return res.status(501).json({
      error: 'oauth_not_available',
      error_description: 'User-bound OAuth is not enabled yet. Use a ChannelDNA API key for MCP access.',
    });
  });

  router.post(['/oauth/token', '/api/oauth/token'], (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    const grantType = req.body?.grant_type || req.query.grant_type;
    const code = req.body?.code || req.query.code;
    const clientId = req.body?.client_id || req.query.client_id;
    const redirectUri = req.body?.redirect_uri || req.query.redirect_uri;
    const codeVerifier = req.body?.code_verifier || req.query.code_verifier;

    if (grantType !== 'authorization_code') {
      return res.status(400).json({ error: 'unsupported_grant_type' });
    }
    const record = typeof code === 'string' ? authCodes.get(code) : undefined;
    if (!record || record.expires_at < Date.now()) {
      if (typeof code === 'string') authCodes.delete(code);
      return res.status(400).json({ error: 'invalid_grant' });
    }
    if (!clientId || record.client_id !== clientId || !registeredClients.has(clientId)) {
      return res.status(400).json({ error: 'invalid_client' });
    }
    if (record.redirect_uri && redirectUri !== record.redirect_uri) {
      return res.status(400).json({ error: 'invalid_grant' });
    }
    if (record.code_challenge) {
      if (!codeVerifier) return res.status(400).json({ error: 'invalid_request' });
      const challenge = record.code_challenge_method === 'plain'
        ? String(codeVerifier)
        : crypto.createHash('sha256').update(String(codeVerifier)).digest('base64url');
      if (challenge !== record.code_challenge) {
        return res.status(400).json({ error: 'invalid_grant' });
      }
    }
    // Codes are single-use, and no code is issued until authorize is bound to
    // a real signed-in user, so this path cannot mint usable tokens today.
    authCodes.delete(record.code);
    return res.status(501).json({
      error: 'oauth_not_available',
      error_description: 'User-bound OAuth is not enabled yet. Use a ChannelDNA API key for MCP access.',
    });
  });

  router.get(['/oauth/userinfo', '/userinfo'], (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    return res.status(401).json({ error: 'invalid_token' });
  });

  router.get('/oauth/jwks', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');

    return res.json({ keys: [] });
  });

  return router;
}
