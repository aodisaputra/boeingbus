'use client'

import { useEffect, useState, useCallback } from "react";
import api from "@/lib/axios";

interface FetchParams {
  page?: number;
  limit?: number;
  search?: string;
  [key: string]: any;
}

export function useFetch<T>(url: string, params: FetchParams = {}) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const res = await api.get(url, { 
        params
      });

      if (res.status !== 200) throw new Error("Failed to fetch");

      setData(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [url, JSON.stringify(params)]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { 
    data, 
    loading, 
    error, 
    refetch: fetchData
  };
}