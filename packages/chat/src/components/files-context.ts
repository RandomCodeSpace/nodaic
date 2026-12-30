'use client';

import { createContext } from 'react';

/** The form of a file that says none itself. In a message field, files are small and flat. */
export const FilesContext = createContext<'card' | 'compact'>('card');
