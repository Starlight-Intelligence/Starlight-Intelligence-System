const SITE = "https://starlightintelligence.org";

const AGENT_DISCOVERY = {
  schema: "starlight.agent-discovery.v1",
  name: "Starlight Intelligence System",
  description:
    "A persistent context and memory architecture for AI agents, built on the Starlight Intelligence Protocol (SIP).",
  url: SITE,
  owner: "Starlight Intelligence Systems",
  interfaces: {
    http: {
      openapi: `${SITE}/api/docs`,
      endpoints: [
        {
          name: "vaults",
          method: "GET",
          url: `${SITE}/api/vaults`,
        },
        {
          name: "vault",
          method: "GET",
          url: `${SITE}/api/vaults/frank`,
          description: "Public vault summary documented in llms.txt.",
        },
        {
          name: "teammates",
          method: "GET",
          url: `${SITE}/api/teammates`,
        },
        {
          name: "workflows",
          method: "GET",
          url: `${SITE}/api/workflows`,
        },
      ],
    },
    mcp: {
      surface: "https://starlightintelligence.ai",
      url: "https://starlightintelligence.ai/mcp",
      transport: "streamable-http",
      note: "Hosted Department OS endpoint listed in agents.md; this site also documents a local MCP server at /quickstart.",
    },
  },
  discovery: {
    llmsTxt: `${SITE}/llms.txt`,
    agentsMd: `${SITE}/agents.md`,
    sitemap: `${SITE}/sitemap.xml`,
    protocol: `${SITE}/protocol`,
    quickstart: `${SITE}/quickstart`,
    github: "https://github.com/frankxai/Starlight-Intelligence-System",
  },
  authority: "read-only",
};

export function GET() {
  return Response.json(AGENT_DISCOVERY, {
    headers: { "cache-control": "public, max-age=3600, s-maxage=86400" },
  });
}
