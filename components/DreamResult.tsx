import React, { useState, useRef, useEffect } from 'react';
import type { GenerateContentResponse } from "@google/genai";
import type { DreamResultProps } from '../types';
import { SendIcon, BrainIcon } from './Icons';
import { Spinner } from './Spinner';

interface ChatMessage {
    role: 'user' | 'model';
    text: string;
}

export const DreamResult: React.FC<DreamResultProps> = ({ dreamText, imageUrl, interpretation, onSaveDream, initialChat }) => {
    const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
    const [userInput, setUserInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const chatContainerRef = useRef<HTMLDivElement>(null);

    const [tags, setTags] = useState<string[]>([]);
    const [tagInput, setTagInput] = useState('');

    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [chatHistory]);

    const handleSendMessage = async () => {
        if (!userInput.trim() || isLoading) return;

        const text = userInput;
        setUserInput('');
        setChatHistory(prev => [...prev, { role: 'user', text }]);
        setIsLoading(true);

        try {
            const response: GenerateContentResponse = await initialChat.sendMessage({ message: text });
            const modelResponse = response.text;
            setChatHistory(prev => [...prev, { role: 'model', text: modelResponse }]);
        } catch (error) {
            console.error("Chat error:", error);
            setChatHistory(prev => [...prev, { role: 'model', text: "Sorry, I lost my train of thought. Could you ask that again?" }]);
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleAddTag = () => {
        const newTag = tagInput.trim().toLowerCase();
        if (newTag && !tags.includes(newTag)) {
            setTags([...tags, newTag]);
            setTagInput('');
        }
    };

    const handleRemoveTag = (tagToRemove: string) => {
        setTags(tags.filter(tag => tag !== tagToRemove));
    };

    return (
        <div className="min-h-screen bg-gray-900 text-gray-200 p-4 sm:p-6 lg:p-8 flex flex-col animate-fade-in">
            <header className="text-center mb-6">
                 <h1 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-500">{interpretation.title}</h1>
                <p className="text-lg text-indigo-300 mt-1">{interpretation.emotionalTheme}</p>
            </header>

            <main className="flex-grow grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-7xl mx-auto w-full">
                {/* Left side: Image and Interpretation */}
                <div className="flex flex-col gap-6">
                    <div className="aspect-square bg-black/50 rounded-2xl shadow-2xl shadow-indigo-500/20 overflow-hidden">
                         <img src={imageUrl} alt="AI generated representation of the dream" className="w-full h-full object-cover" />
                    </div>
                    <div className="bg-gray-800/50 p-6 rounded-2xl backdrop-blur-sm border border-gray-700">
                        <h2 className="text-2xl font-semibold mb-4 text-purple-300 flex items-center gap-2"><BrainIcon className="w-6 h-6" /> Interpretation</h2>
                        <p className="mb-4 text-gray-300">{interpretation.interpretation}</p>
                        <div className="space-y-4">
                            <div>
                                <h3 className="font-bold text-purple-400">Key Symbols:</h3>
                                <ul className="list-disc list-inside ml-2">
                                    {interpretation.keySymbols.map((s, i) => <li key={i}><span className="font-semibold">{s.symbol}:</span> {s.meaning}</li>)}
                                </ul>
                            </div>
                            <div>
                                <h3 className="font-bold text-purple-400">Primary Archetype:</h3>
                                <p><span className="font-semibold">{interpretation.jungianArchetype.archetype}:</span> {interpretation.jungianArchetype.analysis}</p>
                            </div>
                        </div>
                         <details className="mt-4 text-sm">
                            <summary className="cursor-pointer text-gray-500">View original dream text</summary>
                            <p className="mt-2 p-3 bg-gray-900 rounded-lg text-gray-400 italic">{dreamText}</p>
                        </details>
                    </div>
                     {/* Tagging Section */}
                    <div className="bg-gray-800/50 p-6 rounded-2xl backdrop-blur-sm border border-gray-700">
                        <h3 className="text-xl font-semibold mb-3 text-purple-300">Tag Your Dream</h3>
                        <div className="flex flex-wrap gap-2 mb-3">
                            {tags.map(tag => (
                                <span key={tag} className="flex items-center bg-indigo-600 text-white text-sm font-medium px-3 py-1 rounded-full cursor-pointer hover:bg-indigo-500" onClick={() => handleRemoveTag(tag)}>
                                    {tag}
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 ml-2" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                                </span>
                            ))}
                        </div>
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                value={tagInput}
                                onChange={e => setTagInput(e.target.value)}
                                onKeyPress={e => e.key === 'Enter' && handleAddTag()}
                                placeholder="Add a tag (e.g., flying)"
                                className="flex-grow bg-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 px-4 py-2 rounded-full"
                            />
                            <button onClick={handleAddTag} className="px-4 py-2 rounded-full bg-purple-600 hover:bg-purple-500 transition-colors">Add</button>
                        </div>
                    </div>
                </div>

                {/* Right side: Chat */}
                <div className="flex flex-col bg-gray-800/50 rounded-2xl backdrop-blur-sm border border-gray-700 overflow-hidden h-[70vh] lg:h-auto">
                    <h2 className="text-xl font-semibold p-4 border-b border-gray-700 text-purple-300">Explore Your Dream</h2>
                    <div ref={chatContainerRef} className="flex-grow p-4 space-y-4 overflow-y-auto">
                        <div className="p-3 rounded-lg bg-indigo-900/50 text-indigo-200">
                            <p><span className="font-bold">Dream Guide:</span> I'm here to help you explore your dream further. Ask me about any symbols, feelings, or characters that stood out to you.</p>
                        </div>
                        {chatHistory.map((msg, index) => (
                            <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-xs md:max-w-md p-3 rounded-lg ${msg.role === 'user' ? 'bg-purple-800 text-white' : 'bg-gray-700 text-gray-200'}`}>
                                    <p className="whitespace-pre-wrap">{msg.text}</p>
                                </div>
                            </div>
                        ))}
                        {isLoading && (
                            <div className="flex justify-start">
                                <div className="p-3 rounded-lg bg-gray-700">
                                    <Spinner />
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="p-4 border-t border-gray-700">
                        <div className="flex items-center gap-2 bg-gray-900 rounded-full p-1">
                            <input
                                type="text"
                                value={userInput}
                                onChange={e => setUserInput(e.target.value)}
                                onKeyPress={e => e.key === 'Enter' && handleSendMessage()}
                                placeholder="Ask about a symbol..."
                                className="flex-grow bg-transparent focus:outline-none px-4"
                                disabled={isLoading}
                            />
                            <button onClick={handleSendMessage} disabled={isLoading || !userInput.trim()} className="p-2 rounded-full bg-purple-600 hover:bg-purple-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors">
                                <SendIcon className="w-5 h-5 text-white" />
                            </button>
                        </div>
                    </div>
                </div>
            </main>
            <footer className="text-center mt-8">
                <button onClick={() => onSaveDream(tags)} className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-full transition-colors text-lg">Save to Journal</button>
            </footer>
        </div>
    );
};