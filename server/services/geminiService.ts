import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { NegotiationConflict } from '../../src/types/rescuegrid.ts';
import { callOpenRouterNegotiation } from './externalApisService.ts';

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export interface GeminiNegotiationInput {
  incidentTitle: string;
  disasterType: string;
  severity: string;
  affectedPopulation: number;
  conflicts: NegotiationConflict[];
  operatorRevisionNote?: string;
}

export interface GeminiNegotiationResult {
  provider: 'gemini-4-hydrogen' | 'openrouter-llm' | 'deterministic-fallback';
  notice: string;
  overallRationale: string;
  conflictRationales: Array<{
    conflictId: string;
    rationale: string;
    priorityBoostFactor: number;
  }>;
  errorCode?: string;
}

export async function generateNegotiationInsights(
  input: GeminiNegotiationInput,
): Promise<GeminiNegotiationResult> {
  const promptPayload = {
    incidentTitle: input.incidentTitle,
    disasterType: input.disasterType,
    severity: input.severity,
    affectedPopulation: input.affectedPopulation,
    operatorRevisionNote: input.operatorRevisionNote || 'None',
    conflicts: input.conflicts.map((c) => ({
      conflictId: c.id,
      topic: c.topic,
      resourceName: c.resourceName,
      zoneName: c.zoneName,
      resourceAgentProposal: c.resourceAgentProposal,
      riskAgentRecommendation: c.riskAgentRecommendation,
      predictionAgentWarning: c.predictionAgentWarning,
      deterministicRevisedAllocation: c.revisedAllocation,
      availableCap: c.availableCap,
    })),
  };

  const userPrompt = `You are Agent 5 (AI Negotiation Agent) in RescueGrid AI, an Emergency Operations Center decision-support system.
Analyze the resource allocation conflicts below between the Resource Allocation Agent, Risk Assessment Agent, and Predictive Shortage Agent.
Provide clear, concise, operational reasoning for each conflict and an executive rationale for the final compromise.
Return JSON with keys "overallRationale" (string) and "conflictRationales" (array of {conflictId, rationale, priorityBoostFactor}).
IMPORTANT: You must NOT invent inventory numbers or exceed availableCap. All numeric constraints are validated deterministically by the backend. Keep explanations grounded in the simulated scenario data provided.

Scenario & Conflicts:
${JSON.stringify(promptPayload, null, 2)}`;

  const systemInstruction =
    'You are a senior emergency logistics negotiation specialist. Return concise, practical operational rationale in structured JSON. Never fabricate live data or claim routes are verified safe.';

  const ai = getClient();
  if (!ai) {
    const openRouterRes = await callOpenRouterNegotiation(userPrompt, systemInstruction);
    if (openRouterRes) {
      return {
        provider: 'openrouter-llm',
        notice:
          'Natural-language negotiation reasoning generated via OpenRouter API and deterministically validated against inventory limits.',
        overallRationale: openRouterRes.overallRationale,
        conflictRationales: openRouterRes.conflictRationales,
      };
    }

    return {
      provider: 'deterministic-fallback',
      notice:
        'Using deterministic rule-based negotiation engine (configure GEMINI_API_KEY or OPENROUTER_API_KEY in Secrets to enable LLM council reasoning).',
      overallRationale:
        'Allocations were re-balanced deterministically by prioritizing Critical-risk isolated zones while enforcing a mandatory strategic reserve check against replenishment lead times and hard inventory caps.',
      conflictRationales: input.conflicts.map((c) => ({
        conflictId: c.id,
        rationale: c.rationale,
        priorityBoostFactor: 1.0,
      })),
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userPrompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallRationale: {
              type: Type.STRING,
              description:
                '2-3 sentence operational summary of how the agent council resolved conflicting priorities under inventory constraints.',
            },
            conflictRationales: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  conflictId: { type: Type.STRING },
                  rationale: {
                    type: Type.STRING,
                    description: '1-2 sentence explanation justifying the negotiated compromise.',
                  },
                  priorityBoostFactor: {
                    type: Type.NUMBER,
                    description: 'Suggested relative urgency adjustment between 0.9 and 1.15.',
                  },
                },
                required: ['conflictId', 'rationale', 'priorityBoostFactor'],
              },
            },
          },
          required: ['overallRationale', 'conflictRationales'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      overallRationale?: string;
      conflictRationales?: Array<{
        conflictId: string;
        rationale: string;
        priorityBoostFactor: number;
      }>;
    };

    return {
      provider: 'gemini-4-hydrogen',
      notice:
        'Natural-language negotiation reasoning generated via Gemini API and deterministically validated against inventory limits.',
      overallRationale:
        parsed.overallRationale ||
        'Agent Council aligned allocations with Critical zone urgency while honoring hard inventory caps.',
      conflictRationales: Array.isArray(parsed.conflictRationales)
        ? parsed.conflictRationales
        : [],
    };
  } catch (error) {
    const openRouterRes = await callOpenRouterNegotiation(userPrompt, systemInstruction);
    if (openRouterRes) {
      return {
        provider: 'openrouter-llm',
        notice:
          'Gemini API unavailable; negotiation reasoning generated via OpenRouter fallback and validated against inventory caps.',
        overallRationale: openRouterRes.overallRationale,
        conflictRationales: openRouterRes.conflictRationales,
      };
    }

    const rawMessage = error instanceof Error ? error.message : 'Unknown Gemini API error';
    let friendlyReason = rawMessage;
    if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403')) {
      friendlyReason =
        'Gemini API permission denied (403) — check your GEMINI_API_KEY in Settings > Secrets.';
    } else if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('400')) {
      friendlyReason =
        'Gemini API key invalid (400) — verify GEMINI_API_KEY in Settings > Secrets.';
    } else if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
      friendlyReason =
        'Gemini API quota reached (429) — check quota or billing in Settings > Secrets.';
    } else if (friendlyReason.length > 140) {
      friendlyReason = `${friendlyReason.slice(0, 140)}...`;
    }

    return {
      provider: 'deterministic-fallback',
      notice: `${friendlyReason} Executed deterministic constraint negotiation fallback.`,
      overallRationale:
        'Allocations were resolved deterministically to prioritize Critical-risk communities while strictly capping distributed quantities within verified stock.',
      conflictRationales: input.conflicts.map((c) => ({
        conflictId: c.id,
        rationale: c.rationale,
        priorityBoostFactor: 1.0,
      })),
      errorCode: friendlyReason,
    };
  }
}
