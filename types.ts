import type { Chat } from "@google/genai";

export interface DreamInterpretation {
  title: string;
  emotionalTheme: string;
  imagePrompt: string;
  interpretation: string;
  keySymbols: {
    symbol: string;
    meaning: string;
  }[];
  jungianArchetype: {
    archetype: string;
    analysis: string;
  };
}

export interface DreamEntry {
  id: string;
  date: string;
  dreamText: string;
  imageUrl: string;
  interpretation: DreamInterpretation;
  tags: string[];
}


export type AppState = 'IDLE' | 'RECORDING' | 'ANALYZING' | 'RESULT' | 'ERROR';
export type AppView = 'MAIN' | 'JOURNAL';

export interface DreamResultProps {
  dreamText: string;
  imageUrl: string;
  interpretation: DreamInterpretation;
  onSaveDream: (tags: string[]) => void;
  initialChat: Chat;
}