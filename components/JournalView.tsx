import React, { useState, useMemo } from 'react';
import type { DreamEntry } from '../types';

interface JournalViewProps {
  journal: DreamEntry[];
  onBack: () => void;
}

export const JournalView: React.FC<JournalViewProps> = ({ journal, onBack }) => {
    const [searchTerm, setSearchTerm] = useState('');

    const filteredJournal = useMemo(() => {
        if (!searchTerm.trim()) {
            return journal;
        }
        const lowercasedTerm = searchTerm.toLowerCase();
        return journal.filter(entry => 
            entry.tags.some(tag => tag.toLowerCase().includes(lowercasedTerm))
        );
    }, [journal, searchTerm]);

    return (
        <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 lg:p-8 animate-fade-in min-h-screen">
            <header className="flex items-center justify-between mb-6">
                <h1 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-500">My Journal</h1>
                <button onClick={onBack} className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-full transition-colors">
                    Record New Dream
                </button>
            </header>

            <div className="mb-6">
                <input
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Search by tag..."
                    className="w-full bg-gray-800/50 focus:outline-none focus:ring-2 focus:ring-purple-500 px-4 py-2 rounded-full border border-gray-700"
                />
            </div>
            
            <main className="space-y-4">
                {filteredJournal.length > 0 ? (
                    filteredJournal.map(entry => (
                        <details key={entry.id} className="bg-gray-800/50 p-4 rounded-lg border border-gray-700 transition-all overflow-hidden">
                            <summary className="cursor-pointer font-semibold text-lg text-purple-300 flex justify-between items-center">
                                <span>{entry.interpretation.title}</span>
                                <span className="text-sm text-gray-400 font-normal">{new Date(entry.date).toLocaleDateString()}</span>
                            </summary>
                            <div className="mt-4 pt-4 border-t border-gray-700">
                                <div className="flex flex-col md:flex-row gap-4">
                                    <img src={entry.imageUrl} alt="Dream visualization" className="w-full md:w-1/3 aspect-square object-cover rounded-md" />
                                    <div className="flex-grow">
                                        <p className="italic text-gray-400 mb-3">"{entry.dreamText.substring(0, 200)}{entry.dreamText.length > 200 ? '...' : ''}"</p>
                                        <p><span className="font-semibold text-purple-400">Theme:</span> {entry.interpretation.emotionalTheme}</p>
                                        <div className="mt-2 flex flex-wrap gap-2">
                                            {entry.tags.map(tag => (
                                                <span key={tag} className="bg-indigo-600 text-white text-xs font-medium px-2.5 py-1 rounded-full">{tag}</span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </details>
                    ))
                ) : (
                    <div className="text-center py-12">
                        <p className="text-gray-400">{searchTerm ? `No dreams found with the tag "${searchTerm}".` : "Your journal is empty. Record your first dream!"}</p>
                    </div>
                )}
            </main>
        </div>
    );
};