import React, { useState, useCallback, useRef, useEffect } from 'react';
// FIX: 'LiveSession' is not an exported member. Replaced with 'Modality' and 'LiveServerMessage' for live session handling.
import { GoogleGenAI, Modality, LiveServerMessage } from "@google/genai";
import { MicIcon, StopIcon } from './components/Icons';
import { Spinner } from './components/Spinner';
import { getDreamInterpretation, generateDreamImage, createChat } from './services/geminiService';
import type { AppState, AppView, DreamInterpretation, DreamEntry } from './types';
import { DreamResult } from './components/DreamResult';
import { JournalView } from './components/JournalView';
import type { Chat } from "@google/genai";

// Helper functions for audio encoding
function encode(bytes: Uint8Array) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

const ANALYZING_MESSAGES = [
    "Entering the dreamscape...",
    "Decoding subconscious symbols...",
    "Consulting the archetypes...",
    "Painting your psyche...",
    "Connecting to the collective unconscious...",
];

const App: React.FC = () => {
    const [appState, setAppState] = useState<AppState>('IDLE');
    const [appView, setAppView] = useState<AppView>('MAIN');
    const [error, setError] = useState<string | null>(null);
    const [liveTranscript, setLiveTranscript] = useState('');
    const [finalDreamText, setFinalDreamText] = useState('');
    
    const [interpretation, setInterpretation] = useState<DreamInterpretation | null>(null);
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [chat, setChat] = useState<Chat | null>(null);
    const [journal, setJournal] = useState<DreamEntry[]>([]);
    
    const [isLucidMode, setIsLucidMode] = useState(false);
    const [lucidTrigger, setLucidTrigger] = useState('');

    const [analyzingMessage, setAnalyzingMessage] = useState(ANALYZING_MESSAGES[0]);

    // FIX: The 'LiveSession' type is not exported. Using 'any' for the session promise until a proper type is available.
    const sessionPromiseRef = useRef<Promise<any> | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    
    // Load journal from local storage on initial render
    useEffect(() => {
        try {
            const savedJournal = localStorage.getItem('dreamJournal');
            if (savedJournal) {
                setJournal(JSON.parse(savedJournal));
            }
        } catch (err) {
            console.error("Failed to load journal from local storage", err);
        }
    }, []);
    
    // Save journal to local storage whenever it changes
    useEffect(() => {
        try {
            localStorage.setItem('dreamJournal', JSON.stringify(journal));
        } catch (err) {
            console.error("Failed to save journal to local storage", err);
        }
    }, [journal]);

    useEffect(() => {
        let interval: number;
        if (appState === 'ANALYZING') {
            interval = window.setInterval(() => {
                setAnalyzingMessage(prev => {
                    const currentIndex = ANALYZING_MESSAGES.indexOf(prev);
                    const nextIndex = (currentIndex + 1) % ANALYZING_MESSAGES.length;
                    return ANALYZING_MESSAGES[nextIndex];
                });
            }, 2500);
        }
        return () => clearInterval(interval);
    }, [appState]);

    const startRecording = useCallback(async () => {
        setAppState('RECORDING');
        setError(null);
        setLiveTranscript('');
        
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            sessionPromiseRef.current = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                // FIX: Added responseModalities and updated onmessage handler to comply with guidelines for using input transcription.
                config: { 
                    inputAudioTranscription: {},
                    responseModalities: [Modality.AUDIO],
                },
                callbacks: {
                    onopen: () => console.log('Live session opened.'),
                    onmessage: (message: LiveServerMessage) => {
                        if (message.serverContent?.inputTranscription) {
                            const { text } = message.serverContent.inputTranscription;
                            setLiveTranscript(prev => prev + text);
                        }
                        // Per Gemini guidelines, audio output must be handled when transcription is enabled.
                        const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                        if (audioData) {
                            // This application does not use audio output, but we acknowledge it.
                            console.log('Received audio data from model.');
                        }
                    },
                    onerror: (e) => {
                        console.error('Live session error:', e);
                        setError('A connection error occurred. Please try again.');
                        setAppState('ERROR');
                    },
                    onclose: () => console.log('Live session closed.'),
                },
            });

            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            const source = audioContextRef.current.createMediaStreamSource(stream);
            processorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);
            
            processorRef.current.onaudioprocess = (audioProcessingEvent) => {
                const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                const l = inputData.length;
                const int16 = new Int16Array(l);
                for (let i = 0; i < l; i++) {
                    int16[i] = inputData[i] * 32768;
                }
                const pcmBlob = {
                    data: encode(new Uint8Array(int16.buffer)),
                    mimeType: 'audio/pcm;rate=16000',
                };
                sessionPromiseRef.current?.then((session) => {
                   session.sendRealtimeInput({ media: pcmBlob });
                });
            };

            source.connect(processorRef.current);
            processorRef.current.connect(audioContextRef.current.destination);

        } catch (err) {
            console.error("Error starting recording:", err);
            setError("Could not access microphone. Please check your browser permissions.");
            setAppState('ERROR');
        }
    }, []);

    const stopRecordingAndAnalyze = useCallback(async () => {
        if (processorRef.current) {
            processorRef.current.disconnect();
            processorRef.current = null;
        }
        if (audioContextRef.current) {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
        if (sessionPromiseRef.current) {
            sessionPromiseRef.current.then(session => session.close());
            sessionPromiseRef.current = null;
        }

        if (!liveTranscript.trim()) {
            setError("No dream was recorded. Please try again.");
            setAppState('IDLE');
            return;
        }

        setAppState('ANALYZING');
        setFinalDreamText(liveTranscript);

        try {
            const interpretationResult = await getDreamInterpretation(liveTranscript, isLucidMode, lucidTrigger);
            setInterpretation(interpretationResult);

            const imageUrlResult = await generateDreamImage(interpretationResult.imagePrompt);
            setImageUrl(imageUrlResult);
            
            const chatInstance = createChat(liveTranscript, interpretationResult);
            setChat(chatInstance);

            setAppState('RESULT');
        } catch (err: any) {
            console.error("Analysis failed:", err);
            setError(err.message || "An unknown error occurred during analysis.");
            setAppState('ERROR');
        }

    }, [liveTranscript, isLucidMode, lucidTrigger]);

    const handleSaveDream = (tags: string[]) => {
        if (!finalDreamText || !interpretation || !imageUrl) return;

        const newEntry: DreamEntry = {
            id: new Date().toISOString(),
            date: new Date().toISOString(),
            dreamText: finalDreamText,
            interpretation,
            imageUrl,
            tags,
        };
        setJournal(prevJournal => [newEntry, ...prevJournal]);
        handleReset();
    };

    const handleReset = () => {
        setAppState('IDLE');
        setError(null);
        setLiveTranscript('');
        setFinalDreamText('');
        setInterpretation(null);
        setImageUrl(null);
        setChat(null);
    };
    
    const renderMainContent = () => {
        switch (appState) {
            case 'ANALYZING':
                return (
                    <div className="text-center">
                        <Spinner className="w-12 h-12 mx-auto" />
                        <p className="mt-4 text-xl text-indigo-300 transition-opacity duration-500">{analyzingMessage}</p>
                    </div>
                );
            case 'RESULT':
                if (interpretation && imageUrl && chat) {
                    return <DreamResult 
                        dreamText={finalDreamText} 
                        imageUrl={imageUrl} 
                        interpretation={interpretation} 
                        onSaveDream={handleSaveDream}
                        initialChat={chat}
                    />;
                }
                setError("Something went wrong displaying the results.");
                setAppState('ERROR');
                return null;
            case 'ERROR':
                 return (
                    <div className="text-center bg-gray-800/50 p-8 rounded-lg">
                        <h2 className="text-2xl font-bold text-red-400">An Error Occurred</h2>
                        <p className="mt-2 text-red-300">{error}</p>
                        <button onClick={handleReset} className="mt-6 px-6 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-full transition-colors">
                            Try Again
                        </button>
                    </div>
                );
            case 'IDLE':
            case 'RECORDING':
            default:
                return (
                    <div className="text-center p-8 flex flex-col items-center">
                        <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-500">Dream Journal</h1>
                        <p className="mt-2 text-lg text-indigo-300 max-w-2xl">Record your dreams upon waking. Let AI transcribe, interpret, and visualize them for you.</p>

                        <div className="my-8 p-6 bg-gray-800/50 rounded-lg border border-gray-700 w-full max-w-md">
                             <label className="flex items-center justify-center gap-3 cursor-pointer">
                                <span className="font-semibold text-purple-300">Lucid Dream Mode</span>
                                <div className="relative">
                                    <input type="checkbox" checked={isLucidMode} onChange={() => setIsLucidMode(!isLucidMode)} className="sr-only" />
                                    <div className={`block w-14 h-8 rounded-full ${isLucidMode ? 'bg-purple-600' : 'bg-gray-600'}`}></div>
                                    <div className={`dot absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${isLucidMode ? 'transform translate-x-6' : ''}`}></div>
                                </div>
                            </label>
                            {isLucidMode && (
                                <input 
                                    type="text"
                                    value={lucidTrigger}
                                    onChange={e => setLucidTrigger(e.target.value)}
                                    placeholder="Enter your trigger word..."
                                    className="mt-4 w-full bg-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 px-4 py-2 rounded-full text-center"
                                />
                            )}
                        </div>

                        {appState === 'IDLE' && (
                             <button onClick={startRecording} className="group relative w-32 h-32 flex items-center justify-center bg-purple-600 rounded-full text-white shadow-lg shadow-purple-500/30 hover:bg-purple-500 transition-all duration-300 transform hover:scale-105">
                                <span className="absolute inset-0 rounded-full bg-purple-500 opacity-0 group-hover:opacity-50 animate-ping"></span>
                                <MicIcon className="w-12 h-12 z-10" />
                            </button>
                        )}
                        {appState === 'RECORDING' && (
                            <button onClick={stopRecordingAndAnalyze} className="w-32 h-32 flex items-center justify-center bg-red-600 rounded-full text-white shadow-lg shadow-red-500/30 hover:bg-red-500 transition-all duration-300">
                                <StopIcon className="w-10 h-10" />
                            </button>
                        )}
                        <div className="mt-4 h-12 text-gray-400 italic">
                            {liveTranscript ? liveTranscript : (appState === 'RECORDING' ? "Listening..." : "Press the button to start recording.")}
                        </div>
                         <button onClick={() => setAppView('JOURNAL')} className="mt-8 px-6 py-2 border border-indigo-500 text-indigo-300 hover:bg-indigo-500 hover:text-white rounded-full transition-colors">
                            View My Journal ({journal.length})
                        </button>
                    </div>
                );
        }
    };
    
    return (
        <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center font-sans">
           {appView === 'MAIN' ? renderMainContent() : <JournalView journal={journal} onBack={() => setAppView('MAIN')} />}
        </div>
    );
};

export default App;