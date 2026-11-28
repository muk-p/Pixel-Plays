"use client";

import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { API_ENDPOINTS } from '../../config/api';
import { SETUP_ENDPOINTS } from './constants';

// Loads the public parts and setups. Setups are optional: if that request fails
// the section still works with single parts.
export default function usePcPartsData() {
  const [state, setState] = useState({ status: 'loading', parts: [], setups: [], error: '' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      axios.get(API_ENDPOINTS.PC_PARTS.LIST),
      axios.get(SETUP_ENDPOINTS.LIST),
    ]).then(([partsResult, setupsResult]) => {
      if (!active) return;

      if (partsResult.status === 'rejected') {
        console.error('PC parts fetch failed:', partsResult.reason);
        setState({
          status: 'error',
          parts: [],
          setups: [],
          error: partsResult.reason?.response?.data?.message || 'PC parts could not be loaded. Please try again.',
        });
        return;
      }

      if (setupsResult.status === 'rejected') {
        console.warn('PC setups could not be loaded:', setupsResult.reason);
      }

      const partsData = partsResult.value.data?.parts;
      const setupsData = setupsResult.status === 'fulfilled' ? setupsResult.value.data?.setups : [];
      setState({
        status: 'ready',
        parts: Array.isArray(partsData) ? partsData : [],
        setups: Array.isArray(setupsData) ? setupsData.filter((setup) => setup.items?.length) : [],
        error: '',
      });
    });

    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState((current) => ({ ...current, status: 'loading', error: '' }));
    setAttempt((current) => current + 1);
  }, []);

  return { ...state, retry };
}
