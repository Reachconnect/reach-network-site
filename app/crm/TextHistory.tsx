"use client";

// Every WhatsApp text a candidate has had from us: campaigns and one-off messages from the inbox.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Item = { at: string; what: string; status: string | null; reply: string | null };

export default function TextHistory({ candidateId, phone }: { candidateId: string; phone: string | null }) {
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    (async () => {
      const out: Item[] = [];
      const { data: camp } = await supabase
        .from("crm_campaign_recipients")
        .select("sent_at, status, reply_text, crm_campaigns(name)")
        .eq("candidate_id", candidateId)
        .not("sent_at", "is", null)
        .order("sent_at", { ascending: false })
        .limit(30);
      for (const r of (camp ?? []) as unknown as { sent_at: string; status: string; reply_text: string | null; crm_campaigns: { name: string } | null }[]) {
        out.push({ at: r.sent_at, what: `Campaign: ${r.crm_campaigns?.name || "—"}`, status: r.status, reply: r.reply_text });
      }
      const tail = String(phone || "").replace(/\D/g, "").slice(-10);
      if (tail.length === 10) {
        const { data: msgs } = await supabase
          .from("whatsapp_messages")
          .select("created_at, message, template_name, is_auto, phone")
          .eq("direction", "outbound")
          .ilike("phone", `%${tail.slice(-9)}%`)
          .order("created_at", { ascending: false })
          .limit(30);
        for (const m of (msgs ?? []) as { created_at: string; message: string | null; template_name: string | null; is_auto: boolean | null; phone: string | null }[]) {
          if (String(m.phone || "").replace(/\D/g, "").slice(-10) !== tail) continue;
          out.push({ at: m.created_at, what: `${m.is_auto ? "Automatic" : "WhatsApp"}: ${(m.message || m.template_name || "").slice(0, 90)}`, status: null, reply: null });
        }
      }
      out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
      setItems(out.slice(0, 30));
    })();
  }, [candidateId, phone]);

  if (!items) return null;
  const last = items[0];
  const days = last ? Math.floor((Date.now() - Date.parse(last.at)) / 86400000) : null;

  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#1F3447]">💬 Texts sent</h2>
        {last ? (
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${days !== null && days < 14 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
            Last texted {days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`}
          </span>
        ) : (
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">Never texted</span>
        )}
      </div>
      {items.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 text-sm">
          {items.slice(0, 8).map((i, n) => (
            <li key={n} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
              <span className="min-w-0 flex-1 truncate text-slate-700">{i.what}</span>
              <span className="text-xs text-slate-400">
                {new Date(i.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                {i.status === "failed" ? " · failed" : ""}
                {i.reply ? " · replied" : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
