import type { GenerativeModel, LanguageModelCreateOptions } from 'firebase/ai'
import type { InferenceRoute } from '../triage/types.ts'

/**
 * Firebase AI Logic model instances (Gemini Developer API backend).
 *
 *  - hybrid extraction: `InferenceMode.PREFER_ON_DEVICE` — Gemini Nano in
 *    Chrome when available, otherwise the cloud model below.
 *  - planning / SITREP: `InferenceMode.ONLY_IN_CLOUD`.
 *
 * The SDK is imported lazily so unit tests (and a build with no Firebase
 * config) never load it.
 */

/** Cloud fallback for extraction: fast, cheap, free-tier. */
export const HYBRID_CLOUD_MODEL_ID = 'gemini-3.5-flash-lite'

export interface AiCallResult<T> {
  result: T
  route: InferenceRoute
  latencyMs: number
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super('Firebase is not configured (missing .env.local), so Firebase AI Logic is unavailable.')
    this.name = 'AiNotConfiguredError'
  }
}

async function getAiInstance() {
  const { firebaseApp } = await import('../firebase/app.ts')
  if (!firebaseApp) throw new AiNotConfiguredError()
  const sdk = await import('firebase/ai')
  return { sdk, ai: sdk.getAI(firebaseApp, { backend: new sdk.GoogleAIBackend() }) }
}

const hybridCache = new Map<string, Promise<GenerativeModel>>()

type PredictableCreateOptions = LanguageModelCreateOptions & {
  samplingMode: 'most-predictable'
}

export interface HybridModelOptions {
  /** Cache key: one model per (system prompt, schema) pair. */
  key: string
  systemPrompt: string
  jsonSchema: object
}

/** A PREFER_ON_DEVICE model that emits JSON matching `jsonSchema` on both paths. */
export function getHybridJsonModel(options: HybridModelOptions): Promise<GenerativeModel> {
  const cached = hybridCache.get(options.key)
  if (cached) return cached

  const created = getAiInstance().then(({ sdk, ai }) =>
    sdk.getGenerativeModel(ai, {
      mode: sdk.InferenceMode.PREFER_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          // Only takes effect where Chrome supports the web sampling option.
          samplingMode: 'most-predictable',
          expectedInputs: [{ type: 'text', languages: ['en'] }],
          expectedOutputs: [{ type: 'text', languages: ['en'] }],
          initialPrompts: [
            { role: 'system', content: [{ type: 'text', value: options.systemPrompt }] },
          ],
        } as PredictableCreateOptions,
        promptOptions: { responseConstraint: options.jsonSchema },
      },
      inCloudParams: {
        model: HYBRID_CLOUD_MODEL_ID,
        systemInstruction: options.systemPrompt,
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseJsonSchema: options.jsonSchema as Record<string, unknown>,
        },
      },
    }),
  )
  created.catch(() => hybridCache.delete(options.key))
  hybridCache.set(options.key, created)
  return created
}

export interface CloudModelOptions {
  model: string
  systemPrompt: string
  jsonSchema?: object
}

/** An ONLY_IN_CLOUD model for command-post planning. */
export async function getCloudModel(options: CloudModelOptions): Promise<GenerativeModel> {
  const { sdk, ai } = await getAiInstance()
  return sdk.getGenerativeModel(ai, {
    mode: sdk.InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: {
      model: options.model,
      systemInstruction: options.systemPrompt,
      generationConfig: options.jsonSchema
        ? {
            temperature: 0.2,
            responseMimeType: 'application/json',
            responseJsonSchema: options.jsonSchema as Record<string, unknown>,
          }
        : { temperature: 0.3 },
    },
  })
}

/** Map the SDK's `response.inferenceSource` to our route enum. */
export function routeFromInferenceSource(source: string | undefined): 'ON_DEVICE' | 'CLOUD' {
  return source === 'on_device' ? 'ON_DEVICE' : 'CLOUD'
}
