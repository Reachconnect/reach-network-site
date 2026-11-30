"use client";

// Phone bits for the CRM:
//  - CallButton: rings your mobile, then connects you from the business line (via Reach Connect)
//  - NoteBody: shows a note, with call recordings as a "Play" link and long transcripts folded away
import { useState } from "react";
import { supabase } from "@/lib/supabase";

const PHONE_API = "https://reachnetworkconnect.com/api/agency/phone";

export function CallButton({ number, compact = false }: { number: string | null | undefined; compact?: boolean }) {
  const [state, setState] = useState<"idle" | "calling" | "ok" | "error">("idle");
  const [msg, setMsg] = useState("");
  if (!number) return null;

  async function call() {
    setState("calling");
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(PHONE_API, {
        method: "POST",
        headers: { Authorization: `Bearer ${data.session?.access_token || ""}`, "Content-Type": "application/json" },
        body: JSON.stringify({ to: number }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Couldn't call");
      setState("ok");
      setMsg("Answer your mobile");
    } catch (e) {
      setState("error");
      setMsg((e as Error).message);
    }
    setTimeout(() => setState("idle"), 6000);
  }

  const text = state === "calling" ? "Calling…" : state === "idle" ? (compact ? "" : "Call") : msg;
  return (
    <button
      onClick={call}
      disabled={state === "calling"}
      title={`Call ${number} from 0121 816 2469 (your mobile rings first)`}
      className={
        compact
          ? "rounded-lg p-2 text-green-700 hover:bg-green-50"
          : "flex items-center gap-2 rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
      }
    >
      📞{text ? ` ${text}` : ""}
    </button>
  );
}

export function NoteBody({ body }: { body: string }) {
  const [open, setOpen] = useState(false);
  const [main, transcript] = body.split("\nTranscript:\n");
  const parts = main.trim().split(/(https:\/\/\S+)/g);
  return (
    <div className="mt-1.5 text-sm text-slate-800">
      <p className="whitespace-pre-wrap">
        {parts.map((p, i) =>
          p.startsWith("https://") ? (
            <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#F7931E] hover:underline">
              {p.includes("/api/voice/play") ? "Play recording" : p}
            </a>
          ) : (
            <span key={i}>{p}</span>
          )
        )}
      </p>
      {transcript && (
        <>
          <button onClick={() => setOpen(!open)} className="mt-1 text-xs font-semibold text-slate-500 hover:text-[#1F3447]">
            {open ? "Hide transcript" : "Show transcript"}
          </button>
          {open && <p className="mt-1 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{transcript}</p>}
        </>
      )}
    </div>
  );
}
