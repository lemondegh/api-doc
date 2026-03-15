"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { History, FileText, ChevronRight } from "lucide-react";

type ApiDocRecord = {
  id: string;
  title: string;
  input_content: string;
  doc_result: string;
  test_result: string;
  created_at: string;
};

export default function HistorySidebar({
  onSelectRecord,
}: {
  onSelectRecord: (record: ApiDocRecord) => void;
}) {
  const [records, setRecords] = useState<ApiDocRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const supabase = createClient();

  const fetchRecords = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("api_docs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50); // Fetch top 50 recent items

    if (!error && data) {
      setRecords(data as ApiDocRecord[]);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchRecords();
    
    // Optional: Set up realtime listener to auto-update sidebar when new items are generated
    const channel = supabase
      .channel('schema-db-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'api_docs',
        },
        (payload) => {
          setRecords((prev) => [payload.new as ApiDocRecord, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="w-64 border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex flex-col h-screen overflow-hidden shrink-0">
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2">
        <History size={18} className="text-zinc-500" />
        <h2 className="font-semibold text-zinc-800 dark:text-zinc-200 text-sm">최근 생성 문서</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1 scrollbar-thin">
        {isLoading ? (
          <div className="text-sm text-zinc-500 text-center py-4">불러오는 중...</div>
        ) : records.length === 0 ? (
          <div className="text-sm text-zinc-500 text-center py-4">저장된 기록이 없습니다.</div>
        ) : (
          records.map((record) => (
            <button
              key={record.id}
              onClick={() => onSelectRecord(record)}
              className="w-full text-left p-3 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors group flex items-start justify-between"
            >
              <div className="flex flex-col gap-1 overflow-hidden pr-2">
                <span className="font-medium text-sm text-zinc-900 dark:text-zinc-100 truncate flex items-center gap-1.5">
                   <FileText size={14} className="text-blue-500 shrink-0" />
                   {record.title}
                </span>
                <span className="text-xs text-zinc-500">
                  {new Date(record.created_at).toLocaleDateString("ko-KR", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <ChevronRight size={14} className="text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity mt-1 shrink-0" />
            </button>
          ))
        )}
      </div>
    </div>
  );
}
