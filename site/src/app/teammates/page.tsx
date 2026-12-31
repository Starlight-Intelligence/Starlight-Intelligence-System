"use client";

import React, { useState } from "react";
import { SimulationBanner } from "@/components/teammates/SimulationBanner";
import { TeammateSidebar } from "@/components/teammates/TeammateSidebar";
import { TeammateWorkspace } from "@/components/teammates/TeammateWorkspace";
import type {
  Teammate,
  ProjectContext,
  ModelTier,
  TeammateMessage,
  StreamChunk,
} from "@/components/teammates/types";

const INITIAL_PROJECTS: ProjectContext[] = [
  {
    id: "brand-hq",
    name: "FrankX.ai Brand HQ",
    description: "Multi-brand marketing studio and content pipeline",
    activeBranch: "main",
    linkedVaults: ["creative", "strategic"],
  },
  {
    id: "starlight-os",
    name: "Starlight Intelligence Substrate",
    description: "SIP substrate, vaults, and agent harnesses",
    activeBranch: "agent/antigravity/teammates",
    linkedVaults: ["technical", "operational", "wisdom"],
  },
  {
    id: "vision-desk",
    name: "Vision & Advisory Studio",
    description: "Long-horizon roadmap and investment desk",
    activeBranch: "main",
    linkedVaults: ["horizon", "strategic"],
  },
];

const INITIAL_TEAMMATES: Teammate[] = [
  {
    id: "starlight-queen",
    name: "Starlight Queen",
    role: "Autonomous Ecosystem Operator & CIO",
    domain: "orchestration",
    voice: "queen",
    avatarColor: "indigo",
    status: "waiting_approval",
    unreadCount: 1,
    lastActive: "Demo",
    modelTier: "standard",
    connectedTools: ["starlight-memory", "github", "vercel", "refero", "browseros-neo"],
    activeVaults: ["operational", "wisdom", "strategic", "technical"],
    messages: [
      {
        id: "msg-1",
        sender: "teammate",
        content: `This is a sample of the weekly brief I would write:

1. **Offer packaging:** a draft of the advisory package, ready for you to review.
2. **Deploys:** the state of each preview, with a link.
3. **Memory:** what changed in your vaults this week.

I would then ask you to approve any change before it is merged. Send me a request to see the steps I would take.`,
        timestamp: "Sample",
        executionTree: [
          {
            id: "step-1",
            summary: "Would check your repositories for stale branches and security updates",
            durationMs: 0,
            status: "simulated",
            tool: "github",
          },
          {
            id: "step-2",
            summary: "Would look up pricing page references",
            durationMs: 0,
            status: "simulated",
            tool: "refero",
          },
          {
            id: "step-3",
            summary: "Would draft the offer page on its own branch",
            durationMs: 0,
            status: "simulated",
            tool: "git",
          },
        ],
        approvalRequest: {
          id: "appr-1",
          type: "GIT_MERGE",
          title: "Approve a merge (demo)",
          description: "A teammate asks before it merges. This card shows what that looks like.",
          consequences: "Nothing happens in this demo. With a connected repository, this would merge and deploy.",
          details: { Branch: "agent/queen/offer-v1 (example)", Target: "main" },
          status: "pending",
        },
      },
    ],
  },
  {
    id: "search-manager",
    name: "Search Manager",
    role: "Market & AI Lab Intelligence Analyst",
    domain: "intelligence",
    voice: "architect",
    avatarColor: "cyan",
    status: "idle",
    unreadCount: 0,
    lastActive: "Demo",
    modelTier: "light",
    connectedTools: ["perplexity-api", "browseros-neo", "starlight-memory"],
    activeVaults: ["strategic", "wisdom"],
    messages: [
      {
        id: "msg-sm-1",
        sender: "teammate",
        content: "I would track AI model releases, agent benchmarks and competitor launches. Send me a request to see the steps I would take.",
        timestamp: "Sample",
      },
    ],
  },
  {
    id: "github-officer",
    name: "GitHub Officer",
    role: "Code Quality, CI/CD & Sentinel Guardian",
    domain: "safety",
    voice: "sentinel",
    avatarColor: "emerald",
    status: "idle",
    unreadCount: 0,
    lastActive: "Demo",
    modelTier: "standard",
    connectedTools: ["github", "starlight-memory", "sentinel-audit"],
    activeVaults: ["technical", "operational"],
    messages: [
      {
        id: "msg-gh-1",
        sender: "teammate",
        content: "I would review branches for code quality and leaked credentials. Send me a request to see the steps I would take.",
        timestamp: "Sample",
      },
    ],
  },
  {
    id: "community-lead",
    name: "Community Lead",
    role: "Member Engagement & Signal Synthesizer",
    domain: "relational",
    voice: "weaver",
    avatarColor: "violet",
    status: "idle",
    unreadCount: 0,
    lastActive: "Demo",
    modelTier: "light",
    connectedTools: ["discord", "starlight-memory"],
    activeVaults: ["creative", "wisdom"],
    messages: [
      {
        id: "msg-cl-1",
        sender: "teammate",
        content: "I would welcome new members and summarise what they ask about. Send me a request to see the steps I would take.",
        timestamp: "Sample",
      },
    ],
  },
  {
    id: "teammate-builder",
    name: "Teammate Builder",
    role: "Swarm Node & Skill Compiler Studio",
    domain: "foundry",
    voice: "architect",
    avatarColor: "amber",
    status: "idle",
    unreadCount: 0,
    lastActive: "Demo",
    modelTier: "frontier",
    connectedTools: ["foundry-compiler", "starlight-memory"],
    activeVaults: ["technical", "wisdom"],
    messages: [
      {
        id: "msg-tb-1",
        sender: "teammate",
        content: "I would turn a role you describe into a teammate specification. Send me a request to see the steps I would take.",
        timestamp: "Sample",
      },
    ],
  },
];

export default function TeammatesPage() {
  const [teammates, setTeammates] = useState<Teammate[]>(INITIAL_TEAMMATES);
  const [selectedTeammateId, setSelectedTeammateId] = useState<string>("starlight-queen");

  const currentTeammate =
    teammates.find((t) => t.id === selectedTeammateId) || teammates[0];

  const handleSendMessage = async (
    teammateId: string,
    content: string,
    tier?: ModelTier,
    modelId?: string
  ) => {
    const userMsg: TeammateMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      content,
      timestamp: "Just now",
    };

    const streamMsgId = `stream-${Date.now()}`;
    const initialStreamMsg: TeammateMessage = {
      id: streamMsgId,
      sender: "teammate",
      content: "",
      timestamp: "Just now",
      executionTree: [],
    };

    // Optimistically add user message and streaming placeholder; set status to running
    setTeammates((prev) =>
      prev.map((t) =>
        t.id === teammateId
          ? {
              ...t,
              status: "running",
              unreadCount: 0,
              messages: [...t.messages, userMsg, initialStreamMsg],
            }
          : t
      )
    );

    const activeTier = tier || currentTeammate.modelTier;

    try {
      const res = await fetch("/api/teammates/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teammateId,
          prompt: content,
          tier: activeTier,
          model: modelId,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Failed to stream from /api/teammates/stream: ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const event of events) {
          const trimmed = event.trim();
          if (!trimmed.startsWith("data:")) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const chunk: StreamChunk = JSON.parse(jsonStr);

            if (chunk.type === "status" && chunk.status) {
              const newStatus = chunk.status;
              setTeammates((prev) =>
                prev.map((t) =>
                  t.id === teammateId ? { ...t, status: newStatus } : t
                )
              );
            } else if (chunk.type === "step" && chunk.step) {
              const newStep = chunk.step;
              setTeammates((prev) =>
                prev.map((t) =>
                  t.id === teammateId
                    ? {
                        ...t,
                        messages: t.messages.map((m) =>
                          m.id === streamMsgId
                            ? {
                                ...m,
                                executionTree: m.executionTree
                                  ? [...m.executionTree, newStep]
                                  : [newStep],
                              }
                            : m
                        ),
                      }
                    : t
                )
              );
            } else if (chunk.type === "step_update" && chunk.step) {
              const updatedStep = chunk.step;
              setTeammates((prev) =>
                prev.map((t) =>
                  t.id === teammateId
                    ? {
                        ...t,
                        messages: t.messages.map((m) =>
                          m.id === streamMsgId
                            ? {
                                ...m,
                                executionTree: m.executionTree?.map((s) =>
                                  s.id === updatedStep.id
                                    ? { ...s, ...updatedStep }
                                    : s
                                ),
                              }
                            : m
                        ),
                      }
                    : t
                )
              );
            } else if (chunk.type === "approval" && chunk.approvalRequest) {
              const approvalReq = chunk.approvalRequest;
              setTeammates((prev) =>
                prev.map((t) =>
                  t.id === teammateId
                    ? {
                        ...t,
                        status: "waiting_approval",
                        messages: t.messages.map((m) =>
                          m.id === streamMsgId
                            ? {
                                ...m,
                                approvalRequest: approvalReq,
                              }
                            : m
                        ),
                      }
                    : t
                )
              );
            } else if (chunk.type === "message_chunk" && chunk.contentChunk) {
              const chunkContent = chunk.contentChunk;
              setTeammates((prev) =>
                prev.map((t) =>
                  t.id === teammateId
                    ? {
                        ...t,
                        messages: t.messages.map((m) =>
                          m.id === streamMsgId
                            ? {
                                ...m,
                                content: chunkContent,
                              }
                            : m
                        ),
                      }
                    : t
                )
              );
            } else if (chunk.type === "done" && chunk.message) {
              const finalMsg = chunk.message;
              setTeammates((prev) =>
                prev.map((t) =>
                  t.id === teammateId
                    ? {
                        ...t,
                        status: finalMsg.approvalRequest
                          ? "waiting_approval"
                          : "idle",
                        messages: t.messages.map((m) =>
                          m.id === streamMsgId
                            ? {
                                ...m,
                                ...finalMsg,
                                id: streamMsgId,
                              }
                            : m
                        ),
                      }
                    : t
                )
              );
            } else if (chunk.type === "error") {
              console.error("Stream error event:", chunk.error);
            }
          } catch (parseError) {
            console.error("Failed to parse SSE JSON chunk:", parseError);
          }
        }
      }
    } catch (err) {
      console.warn("SSE stream failed, executing standard fallback:", err);
      // Fallback to static POST or local reply
      try {
        const res = await fetch("/api/teammates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            teammateId,
            prompt: content,
            tier: activeTier,
            model: modelId,
          }),
        });
        const data = await res.json();
        if (data?.message) {
          setTeammates((prev) =>
            prev.map((t) =>
              t.id === teammateId
                ? {
                    ...t,
                    status: data.message.approvalRequest
                      ? "waiting_approval"
                      : "idle",
                    messages: t.messages.map((m) =>
                      m.id === streamMsgId
                        ? { ...data.message, id: streamMsgId }
                        : m
                    ),
                  }
                : t
            )
          );
          return;
        }
      } catch {
        // Local offline fallback
      }

      const fallbackReply: TeammateMessage = {
        id: streamMsgId,
        sender: "teammate",
        content: "The demo could not be reached, so there are no steps to show. Nothing was run.",
        timestamp: "Just now",
      };

      setTeammates((prev) =>
        prev.map((t) =>
          t.id === teammateId
            ? {
                ...t,
                status: "idle",
                messages: t.messages.map((m) =>
                  m.id === streamMsgId ? fallbackReply : m
                ),
              }
            : t
        )
      );
    }
  };

  const handleApproveAction = async (requestId: string) => {
    setTeammates((prev) =>
      prev.map((t) => ({
        ...t,
        status: t.messages.some((m) => m.approvalRequest?.id === requestId)
          ? "idle"
          : t.status,
        messages: t.messages.map((m) =>
          m.approvalRequest?.id === requestId
            ? {
                ...m,
                approvalRequest: { ...m.approvalRequest, status: "approved" },
              }
            : m
        ),
      }))
    );

    try {
      await fetch("/api/teammates/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action: "approve" }),
      });
    } catch {
      // Local state already updated
    }
  };

  const handleRejectAction = async (requestId: string) => {
    setTeammates((prev) =>
      prev.map((t) => ({
        ...t,
        status: t.messages.some((m) => m.approvalRequest?.id === requestId)
          ? "idle"
          : t.status,
        messages: t.messages.map((m) =>
          m.approvalRequest?.id === requestId
            ? {
                ...m,
                approvalRequest: { ...m.approvalRequest, status: "rejected" },
              }
            : m
        ),
      }))
    );

    try {
      await fetch("/api/teammates/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action: "reject" }),
      });
    } catch {
      // Local state already updated
    }
  };

  return (
    <div className="flex h-[calc(100dvh-4rem)] w-full flex-col overflow-hidden bg-[#06080e]">
      <SimulationBanner />
      <div className="flex min-h-0 flex-1">
      {/* Sidebar: Teammates & Projects */}
      <TeammateSidebar
        teammates={teammates}
        projects={INITIAL_PROJECTS}
        selectedTeammateId={selectedTeammateId}
        onSelectTeammate={(id) => {
          setSelectedTeammateId(id);
          // Mark unread as 0 on selection
          setTeammates((prev) =>
            prev.map((t) => (t.id === id ? { ...t, unreadCount: 0 } : t))
          );
        }}
      />

      {/* Main Workspace Canvas & Thread */}
      <main className="flex-1 flex min-w-0">
        <TeammateWorkspace
          teammate={currentTeammate}
          onSendMessage={handleSendMessage}
          onApproveAction={handleApproveAction}
          onRejectAction={handleRejectAction}
        />
      </main>
      </div>
    </div>
  );
}
