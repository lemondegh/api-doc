"use client";

import React, { useState } from "react";
import { Upload, Download, Copy, FileCode, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { generateApiDocsAndTests } from "./actions/generate";
import HistorySidebar from "@/components/sidebar/HistorySidebar";

// 인터페이스 일치
type ApiDocRecord = {
  id: string;
  title: string;
  input_content: string;
  doc_result: string;
  test_result: string;
  created_at: string;
};

export default function ApiDevTools() {
  const [inputCode, setInputCode] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [activeTab, setActiveTab] = useState<"doc" | "test">("doc");
  const [isLoading, setIsLoading] = useState(false);
  
  const [docResult, setDocResult] = useState("# API 문서\n\n코드를 입력하고 분석 버튼을 클릭하면, 명세서가 이 곳에 생성됩니다.");
  const [testResult, setTestResult] = useState("// 테스트 코드\n\n코드를 입력하고 분석 버튼을 클릭하면, 테스트 코드가 이 곳에 생성됩니다.");
  
  const [copiedType, setCopiedType] = useState<"doc" | "test" | null>(null);

  // 사이드바에서 과거 기록 클릭 시 에디터 세팅
  const handleSelectRecord = (record: ApiDocRecord) => {
    setInputCode(record.input_content || "");
    setDocResult(record.doc_result || "");
    setTestResult(record.test_result || "");
    setActiveTab("doc"); // 복귀 시 기본 탭으로 이동
  };

  // 1. Drag & Drop 커스텀 훅 / 로직
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const file = e.dataTransfer.files[0];
    if (!file) return;

    // 허용된 확장자 확인
    const validExtensions = [".py", ".js", ".ts", ".json"];
    const isValid = validExtensions.some((ext) => file.name.endsWith(ext));
    
    if (isValid) {
      const text = await file.text();
      setInputCode(text);
    } else {
      alert("지원하지 않는 파일 형식입니다. (.py, .js, .ts, .json 만 지원)");
    }
  };

  // 2. 파일 다운로드 로직
  const handleDownload = (type: "doc" | "test") => {
    const content = type === "doc" ? docResult : testResult;
    // 확장자를 분기처리 (.md 혹은 .test.js 등)
    const filename = type === "doc" ? "api_document.md" : "api_test_spec.js";
    
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 3. 클립보드 복사 로직
  const handleCopy = (type: "doc" | "test") => {
    const content = type === "doc" ? docResult : testResult;
    navigator.clipboard.writeText(content);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000); // 2초 뒤 원복
  };

  // 4. API 분석 생성 요청 트리거
  const handleGenerate = async () => {
    if (!inputCode.trim()) {
      alert("분석할 API 코드를 입력해주세요.");
      return;
    }

    setIsLoading(true);
    setDocResult("분석 중입니다. 잠시만 기다려주세요...");
    setTestResult("분석 중입니다. 잠시만 기다려주세요...");

    try {
      const result = await generateApiDocsAndTests(inputCode);
      
      if (result.success && result.doc && result.test) {
        setDocResult(result.doc);
        setTestResult(result.test);
        if (result.dbWarning) {
          console.warn(result.dbWarning);
        }
      } else {
        alert("분석 실패: " + result.error);
        setDocResult("# 오류 발생\n\n" + result.error);
        setTestResult("// 오류 발생\n\n" + result.error);
      }
    } catch (err) {
      console.error(err);
      alert("요청 중 문제가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex w-full h-screen overflow-hidden bg-zinc-50 dark:bg-zinc-950 font-sans">
      {/* ================= 최좌측: 히스토리 사이드바 ================= */}
      <HistorySidebar onSelectRecord={handleSelectRecord} />

      {/* ================= 우측: 메인 작업 영역 ================= */}
      <div className="flex-1 flex text-zinc-900 dark:text-zinc-100 p-4 gap-4 h-full">
        {/* 좌측: 입력 에디터 */}
        <div 
          className={`flex-1 flex flex-col rounded-xl border-2 transition-all ${
            isDragging 
              ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20" 
              : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="flex items-center justify-between p-4 border-b border-zinc-200 dark:border-zinc-800">
            <h2 className="font-semibold flex items-center gap-2">
              <FileCode size={18} className="text-blue-500" /> 
              API 코드 입력
            </h2>
            <span className="text-xs font-medium text-zinc-500 flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded">
              <Upload size={14} /> Drop .py, .js, .ts, .json
            </span>
          </div>
          
          <textarea
            className="flex-1 w-full p-4 bg-transparent resize-none outline-none font-mono text-sm leading-relaxed"
            placeholder="여기에 코드를 직접 입력하거나 파일을 드래그 앤 드롭으로 업로드 하세요..."
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
          />
          
          {/* 분석 버튼 */}
          <div className="p-4 border-t border-zinc-200 dark:border-zinc-800">
            <button
              onClick={handleGenerate}
              disabled={isLoading || !inputCode.trim()}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-400 dark:disabled:bg-zinc-700 text-white font-semibold rounded-lg transition-colors shadow-sm"
            >
              {isLoading ? (
                <><Loader2 size={18} className="animate-spin" /> AI 분석 중...</>
              ) : (
                <><Sparkles size={18} /> API 분석 및 문서/테스트 생성하기</>
              )}
            </button>
          </div>
        </div>

        {/* 우측: 출력 프리뷰 */}
        <div className="flex-1 flex flex-col rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-sm">
          {/* 상단 탭 & 액션 버튼 */}
          <div className="flex items-center justify-between p-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
            <div className="flex space-x-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg">
              <button
                onClick={() => setActiveTab("doc")}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                  activeTab === "doc" ? "bg-white dark:bg-zinc-700 shadow-sm" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                API 문서 (Markdown)
              </button>
              <button
                onClick={() => setActiveTab("test")}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                  activeTab === "test" ? "bg-white dark:bg-zinc-700 shadow-sm" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                테스트 코드
              </button>
            </div>

            <div className="flex items-center space-x-2 px-2">
              {/* 복사 버튼 */}
              <button 
                onClick={() => handleCopy(activeTab)}
                className="group flex items-center gap-1.5 p-1.5 px-3 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-md transition-colors"
                title="코드 복사"
              >
                {copiedType === activeTab ? (
                  <><CheckCircle2 size={16} className="text-green-500" /> 복사됨</>
                ) : (
                  <><Copy size={16} className="group-hover:scale-110 transition-transform" /> 복사</>
                )}
              </button>

              <div className="w-px h-4 bg-zinc-300 dark:bg-zinc-700" />

              {/* 다운로드 버튼 */}
              <button 
                onClick={() => handleDownload(activeTab)}
                className="flex items-center gap-1.5 p-1.5 px-3 text-sm font-medium text-zinc-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-md transition-colors"
                title="파일로 다운로드"
              >
                <Download size={16} /> 다운로드
              </button>
            </div>
          </div>

          {/* 결과 영역 */}
          <div className="flex-1 p-4 bg-zinc-50/30 dark:bg-zinc-950/30">
             <textarea
              className="w-full h-full bg-transparent resize-none outline-none font-mono text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed"
              readOnly
              value={activeTab === "doc" ? docResult : testResult}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
