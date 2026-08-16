
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleGenAI } from "https://esm.sh/@google/genai@0.2.0";
import OpenAI from "https://esm.sh/openai@4.28.0";
import Anthropic from "https://esm.sh/@anthropic-ai/sdk@0.17.1";

// Declare Deno global for TypeScript environment
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// =====================================================================================
//  AI MODEL REGISTRY - USER CONFIGURATION
// =====================================================================================
const MODEL_REGISTRY = [
  // --- GOOGLE GEMINI MODELS ---
  {
    id: 'gemini-3-flash-preview',
    name: 'Gemini 3 Flash',
    provider: 'google',
    requiredEnvVar: 'GEMINI_API_KEY',
    premium: false,
    description: 'Fastest and most cost-effective multimodal model.'
  },
  {
    id: 'gemini-3-pro-preview',
    name: 'Gemini 3 Pro',
    provider: 'google',
    requiredEnvVar: 'GEMINI_API_KEY',
    premium: true,
    description: 'Best performing model for complex reasoning and coding.'
  },
  {
    id: 'gemini-3.1-flash-lite-preview',
    name: 'Gemini 3.1 Flash Lite',
    provider: 'google',
    requiredEnvVar: 'GEMINI_API_KEY',
    premium: false,
    description: 'Optimized for speed and low latency.'
  },
  {
    id: 'gemini-2.5-flash-preview',
    name: 'Gemini 2.5 Flash',
    provider: 'google',
    requiredEnvVar: 'GEMINI_API_KEY',
    premium: false,
    description: 'Previous generation fast model.'
  },
  {
    id: 'gemini-2.5-pro-preview',
    name: 'Gemini 2.5 Pro',
    provider: 'google',
    requiredEnvVar: 'GEMINI_API_KEY',
    premium: true,
    description: 'Previous generation reasoning model.'
  },

  // --- OPENAI MODELS ---
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'openai',
    requiredEnvVar: 'OPENAI_API_KEY',
    premium: true,
    description: 'Flagship model from OpenAI.'
  },
  {
    id: 'gpt-4-turbo',
    name: 'GPT-4 Turbo',
    provider: 'openai',
    requiredEnvVar: 'OPENAI_API_KEY',
    premium: true,
    description: 'High-capability model with updated knowledge.'
  },

  // --- ANTHROPIC MODELS ---
  {
    id: 'claude-3-opus',
    name: 'Claude 3 Opus',
    provider: 'anthropic',
    requiredEnvVar: 'ANTHROPIC_API_KEY',
    premium: true,
    description: 'Most powerful model from Anthropic.'
  },
  {
    id: 'claude-3-sonnet',
    name: 'Claude 3 Sonnet',
    provider: 'anthropic',
    requiredEnvVar: 'ANTHROPIC_API_KEY',
    premium: false,
    description: 'Balanced model for enterprise workloads.'
  }
];

// Retry wrapper with exponential backoff
async function retryOperation<T>(operation: () => Promise<T>, retries = 2, baseDelay = 1000): Promise<T> {
  try {
    return await operation();
  } catch (error: any) {
    const msg = (error.message || JSON.stringify(error)).toLowerCase();
    const isTransient = msg.includes("503") || msg.includes("429") || msg.includes("unavailable") || msg.includes("overloaded");
    
    if (retries > 0 && isTransient) {
      console.warn(`[AI] Transient Error (${msg}). Retrying in ${baseDelay}ms...`);
      await new Promise(resolve => setTimeout(resolve, baseDelay));
      return retryOperation(operation, retries - 1, baseDelay * 2);
    }
    throw error;
  }
}

Deno.serve(async (req: any) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    
    // ---------------------------------------------------------
    // ACTION: GET AVAILABLE MODELS
    // ---------------------------------------------------------
    if (body.action === 'get_models') {
        const availableModels = MODEL_REGISTRY.filter(model => {
            const hasKey = Deno.env.get(model.requiredEnvVar);
            return !!hasKey;
        }).map(m => ({
            id: m.id,
            name: m.name,
            provider: m.provider === 'google' ? 'Google' : m.provider === 'openai' ? 'OpenAI' : 'Anthropic',
            premium: m.premium,
            description: m.description
        }));

        return new Response(JSON.stringify({ models: availableModels }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
    }

    // ---------------------------------------------------------
    // ACTION: CHAT GENERATION (Default)
    // ---------------------------------------------------------
    const { history, message, systemInstruction, model = 'gemini-3-flash-preview', tier, grounding, gemId, assignmentContext } = body;

    // Find model config
    const modelConfig = MODEL_REGISTRY.find(m => m.id === model) || MODEL_REGISTRY[0];
    
    // --- CONTEXT PREPARATION ---
    let finalSystemInstruction = systemInstruction;
    let finalMessage = message;
    let finalParts: any[] = [{ text: message }];

    // 1. Assignment Context Injection
    if (assignmentContext) {
        finalSystemInstruction += `\n\n[ASSIGNMENT CONTEXT]\nYou are assisting with the assignment: "${assignmentContext.title}".\nDescription: ${assignmentContext.description}\n\nYour goal is to help brainstorm solutions, explain concepts, and provide Python code snippets where applicable. Do not solve the assignment directly, but guide the student.`;
    }

    // 2. Gem Context Injection (RAG-lite)
    if (gemId) {
        // Fetch Gem Data
        const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
        const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

        const { data: gem } = await supabase.from('hub_e_gems').select('*').eq('id', gemId).single();
        
        if (gem) {
            finalSystemInstruction += `\n\n[GEM INSTRUCTIONS]\n${gem.system_instructions}`;
            
            // Fetch Gem Files (if any)
            if (gem.file_paths && gem.file_paths.length > 0) {
                const R2_PUBLIC_DOMAIN = Deno.env.get("R2_PUBLIC_DOMAIN");
                
                for (const path of gem.file_paths) {
                    try {
                        let fileUrl = path;
                        // If path is just a filename/key, construct full URL
                        if (!path.startsWith('http')) {
                            if (!R2_PUBLIC_DOMAIN) {
                                console.error("R2_PUBLIC_DOMAIN not set, cannot fetch gem file:", path);
                                continue;
                            }
                            fileUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, "")}/${path}`;
                        }

                        console.log(`[Hub-AI] Fetching Gem Doc: ${fileUrl}`);
                        const fileRes = await fetch(fileUrl);
                        
                        if (fileRes.ok) {
                            const buffer = await fileRes.arrayBuffer();
                            const mimeType = fileRes.headers.get("content-type") || "application/octet-stream";
                            
                            if (modelConfig.provider === 'google' && mimeType === 'application/pdf') {
                                const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
                                finalParts.push({
                                    inlineData: {
                                        mimeType: mimeType,
                                        data: base64
                                    }
                                });
                            } else {
                                // Fallback for text files or non-Google models
                                if (mimeType.startsWith('text/') || path.endsWith('.md') || path.endsWith('.txt') || path.endsWith('.py') || mimeType.includes('json') || mimeType.includes('javascript')) {
                                    const text = new TextDecoder().decode(buffer);
                                    finalSystemInstruction += `\n\n[FILE: ${path}]\n${text}`;
                                }
                            }
                        } else {
                            console.error(`[Hub-AI] Failed to fetch file ${fileUrl}: ${fileRes.status}`);
                        }
                    } catch (err) {
                        console.error(`[Hub-AI] Error processing file ${path}:`, err);
                    }
                }
            }
        }
    }

    // 3. Grounding (User Upload)
    if (grounding && grounding.data) {
        if (modelConfig.provider === 'google' && grounding.mimeType.startsWith('image/')) {
            if (tier !== 'PREMIUM') throw new Error("Image analysis requires Premium Tier.");
            finalParts.push({
                inlineData: {
                    mimeType: grounding.mimeType,
                    data: grounding.data
                }
            });
        } else {
            finalMessage = `CONTEXT:\n${grounding.data}\n\nQUERY:\n${message}`;
            finalParts = [{ text: finalMessage }];
        }
    }

    // ---------------------------------------------------------
    // PROVIDER: OPENAI
    // ---------------------------------------------------------
    if (modelConfig.provider === 'openai') {
        const apiKey = Deno.env.get("OPENAI_API_KEY");
        if (!apiKey) throw new Error("OpenAI API Key not configured.");

        const openai = new OpenAI({ apiKey });
        
        const messages = [
            { role: "system", content: finalSystemInstruction },
            ...history.map((msg: any) => ({ role: msg.role === 'bot' ? 'assistant' : 'user', content: msg.content })),
            { role: "user", content: finalMessage } // Use finalMessage (text only for now)
        ];

        const completion = await retryOperation(() => openai.chat.completions.create({
            messages,
            model: model,
            temperature: tier === 'FREE' ? 0.3 : 0.5,
        }));

        return new Response(JSON.stringify({ 
            text: completion.choices[0].message.content,
            usageMetadata: { totalTokenCount: completion.usage?.total_tokens || 0 }
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ---------------------------------------------------------
    // PROVIDER: ANTHROPIC
    // ---------------------------------------------------------
    else if (modelConfig.provider === 'anthropic') {
        const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
        if (!apiKey) throw new Error("Anthropic API Key not configured.");

        const anthropic = new Anthropic({ apiKey });

        const msg = await retryOperation(() => anthropic.messages.create({
            model: model,
            max_tokens: 1024,
            system: finalSystemInstruction,
            messages: [
                ...history.map((m: any) => ({ role: m.role === 'bot' ? 'assistant' : 'user', content: m.content })),
                { role: "user", content: finalMessage }
            ]
        }));

        return new Response(JSON.stringify({ 
            text: msg.content[0].text,
            usageMetadata: { totalTokenCount: msg.usage.input_tokens + msg.usage.output_tokens }
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ---------------------------------------------------------
    // PROVIDER: GOOGLE (Gemini) - DEFAULT
    // ---------------------------------------------------------
    else {
        const apiKey = Deno.env.get("GEMINI_API_KEY");
        if (!apiKey) {
            return new Response(JSON.stringify({ error: "Server Configuration Error: Gemini API Key missing." }), {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
                status: 200 
            });
        }

        const ai = new GoogleGenAI({ apiKey });
        
        const sdkHistory = history.map((msg: any) => ({
            role: msg.role === 'bot' ? 'model' : 'user',
            parts: [{ text: msg.content }]
        }));

        const chat = ai.chats.create({
            model: model,
            config: {
                systemInstruction: finalSystemInstruction,
                temperature: tier === 'FREE' ? 0.3 : 0.5,
            },
            history: sdkHistory
        });

        try {
            const result = await retryOperation(async () => {
                if (finalParts.length > 1 || finalParts[0].inlineData) {
                    return await chat.sendMessage({ message: finalParts });
                } else {
                    return await chat.sendMessage({ message: finalMessage });
                }
            });

            return new Response(JSON.stringify({ 
                text: result.text,
                usageMetadata: result.usageMetadata 
            }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

        } catch (apiError: any) {
            console.error("Google AI API Failed:", apiError);
            let friendlyMsg = "An unexpected error occurred with the AI Engine.";
            const errMsg = (apiError.message || "").toLowerCase();

            if (errMsg.includes("503") || errMsg.includes("unavailable")) {
                friendlyMsg = "GOOGLE'S AI SERVERS ARE CURRENTLY OFFLINE (Overloaded). Please try again in 1 minute.";
            } else if (errMsg.includes("429")) {
                friendlyMsg = "Traffic Limit Reached. Please slow down.";
            } else if (errMsg.includes("safety")) {
                friendlyMsg = "Response blocked by safety filters.";
            }

            return new Response(JSON.stringify({ error: friendlyMsg }), {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
                status: 200 
            });
        }
    }

  } catch (error: any) {
    console.error("Edge Function Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
