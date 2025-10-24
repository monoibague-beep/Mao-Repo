import { GoogleGenAI, Type, GenerateContentResponse, Chat } from "@google/genai";
import type { DreamInterpretation } from '../types';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function getDreamInterpretation(dreamText: string, isLucidMode: boolean, lucidTrigger: string): Promise<DreamInterpretation> {
  try {

    let prompt = `Analyze the following dream text. Provide a structured psychological interpretation based on Jungian archetypes. The user has just woken up, so be insightful yet comforting. Dream: "${dreamText}"`;

    if (isLucidMode && lucidTrigger) {
      prompt += `\n\nIMPORTANT: The user is practicing lucid dreaming. Their trigger word is "${lucidTrigger}". Subtly and naturally weave this exact word into the 'interpretation' text. It should feel like a natural part of the analysis, intended to act as a potential reality check for the user if they re-read it later. Do not mention that you are doing this.`;
    }

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "A creative, evocative title for the dream." },
            emotionalTheme: { type: Type.STRING, description: "The core emotional theme of the dream (e.g., anxiety, freedom, confusion)." },
            imagePrompt: { type: Type.STRING, description: "A short, vivid prompt for a surrealist art generator that captures the dream's essence. Focus on feelings and visuals. Do not include words like 'surreal', 'painting', or 'art'."},
            interpretation: { type: Type.STRING, description: "A 2-3 sentence psychological interpretation of the dream's main narrative and feelings." },
            keySymbols: {
              type: Type.ARRAY,
              description: "A list of 2-3 key symbols from the dream and their potential meanings.",
              items: {
                type: Type.OBJECT,
                properties: {
                  symbol: { type: Type.STRING },
                  meaning: { type: Type.STRING }
                },
                required: ['symbol', 'meaning']
              }
            },
            jungianArchetype: {
              type: Type.OBJECT,
              description: "Identify the most prominent Jungian archetype present in the dream.",
              properties: {
                archetype: { type: Type.STRING, description: "e.g., The Shadow, The Anima/Animus, The Wise Old Man." },
                analysis: { type: Type.STRING, description: "How this archetype manifests in the dream and what it might signify for the dreamer." }
              },
              required: ['archetype', 'analysis']
            }
          },
        },
      },
    });

    const jsonText = response.text.trim();
    return JSON.parse(jsonText);
  } catch (error) {
    console.error("Error getting dream interpretation:", error);
    throw new Error("Failed to interpret the dream. The spirits of slumber are quiet right now.");
  }
}

export async function generateDreamImage(prompt: string): Promise<string> {
    try {
        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: `Surrealist, dreamlike, ethereal, high-detail. A visual representation of the following concept: ${prompt}`,
            config: {
              numberOfImages: 1,
              outputMimeType: 'image/png',
              aspectRatio: '1:1',
            },
        });

        if (response.generatedImages && response.generatedImages.length > 0) {
            const base64ImageBytes = response.generatedImages[0].image.imageBytes;
            return `data:image/png;base64,${base64ImageBytes}`;
        } else {
            throw new Error("No image was generated.");
        }
    } catch (error) {
        console.error("Error generating dream image:", error);
        throw new Error("Failed to generate the dream image. The dream canvas remains blank.");
    }
}

export function createChat(dreamText: string, interpretation: DreamInterpretation): Chat {
    const systemInstruction = `You are a helpful and insightful dream analysis chatbot. The user has just shared a dream and received an initial analysis. Your role is to answer their follow-up questions about specific symbols, feelings, or parts of the dream.
    
    Here is the dream: "${dreamText}"
    
    Here is the initial interpretation:
    - Title: ${interpretation.title}
    - Emotional Theme: ${interpretation.emotionalTheme}
    - Interpretation: ${interpretation.interpretation}
    - Key Symbols: ${interpretation.keySymbols.map(s => `${s.symbol}: ${s.meaning}`).join(', ')}
    - Main Archetype: ${interpretation.jungianArchetype.archetype} (${interpretation.jungianArchetype.analysis})
    
    Be supportive, curious, and use the context of the dream and initial analysis to provide deeper insights. Do not repeat the initial analysis unless asked. Keep your answers concise and focused on the user's question.`;

    return ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
            systemInstruction,
        },
    });
}