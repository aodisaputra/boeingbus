"use client"

import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';

interface SearchBarProps {
  placeholder?: string;
  onSearch: (value: string) => void;
  className?: string;
  delay?: number;
}

export default function SearchBar({
  placeholder = "Search",
  onSearch,
  className = "",
  delay = 500
}: SearchBarProps) {
  const [query, setQuery] = useState("");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    timerRef.current = window.setTimeout(() => {
      onSearch(query);
    }, delay);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [query, delay]);

  const submitSearch = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    onSearch(query);
  };

  const handleClear = () => {
    setQuery("");
  };

  return (
    <div className={`relative w-full max-w-md ${className}`}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={submitSearch}
        aria-label="Cari"
        className="absolute left-1 top-1/2 z-10 h-8 w-8 -translate-y-1/2 rounded-lg text-green-700 hover:bg-green-50"
      >
        <Search className="h-4 w-4" />
      </Button>

      <Input
        type="text"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            submitSearch();
          }
        }}
        aria-label={placeholder}
        className="pl-11 pr-10"
        placeholder={placeholder}
      />

      {query && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Hapus pencarian"
          className="absolute inset-y-0 right-0 flex cursor-pointer items-center pr-3 text-gray-400 transition hover:text-green-700"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
