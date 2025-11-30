"use client";

import React, { useState } from 'react';
import { Copy, Check, Link as LinkIcon } from 'lucide-react';

export default function JoinCodeChip({ joinCode }: { joinCode: string }) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const copyToClipboard = async (text: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      return true;
    } catch (e) {
      return false;
    }
  };

  const handleCopyCode = async () => {
    const ok = await copyToClipboard(String(joinCode).toUpperCase());
    if (!ok) return;
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = async () => {
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const url = `${origin}/cohorts/join?jc=${encodeURIComponent(String(joinCode))}`;
      const ok = await copyToClipboard(url);
      if (!ok) return;
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (e) {
      // ignore
    }
  };

  return (
    <div className="inline-flex items-center gap-2 bg-slate-200 text-slate-900 rounded-md px-2 py-0.5 text-sm font-medium">
      <span className="text-xs uppercase tracking-wider font-semibold text-slate-500 leading-none">JOIN CODE:</span>
      <span className="font-mono tracking-wide text-slate-500 leading-none">{String(joinCode).toUpperCase()}</span>

      <div className="inline-flex items-center gap-0.5 ml-0">
        <button
          type="button"
          onClick={handleCopyCode}
          title="Copy code"
          aria-label="Copy join code"
          className="p-0.5 rounded hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300 flex items-center justify-center h-5 w-5"
        >
          {copiedCode ? <Check className="h-4 w-4 text-green-600 leading-none" /> : <Copy className="h-4 w-4 text-slate-600 leading-none" />}
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          title="Copy join link"
          aria-label="Copy join link"
          className="p-0.5 rounded hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300 flex items-center justify-center h-5 w-5"
        >
          {copiedLink ? <Check className="h-4 w-4 text-green-600 leading-none" /> : <LinkIcon className="h-4 w-4 text-slate-600 leading-none" />}
        </button>
      </div>
    </div>
  );
}
