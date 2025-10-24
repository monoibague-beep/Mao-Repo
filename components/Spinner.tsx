
import React from 'react';

export const Spinner: React.FC<{ className?: string }> = ({ className = "w-5 h-5" }) => (
    <div className="flex justify-center items-center">
        <div className={`${className} animate-spin rounded-full border-2 border-t-transparent border-white`}></div>
    </div>
);
