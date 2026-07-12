"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

const SERVER_URL =
  process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:3001";

type Status = "loading" | "online" | "offline";
type Mode = "compare" | "news";

interface NewsArticle {
  title: string;
  description: string;
  url: string;
  publishedAt: string;
  publisher: string;
  imageUrl?: string;
}

interface NewsAnswer {
  news: NewsArticle[];
}

interface ModelAnswer {
  model: string;
  ok: boolean;
  format?: "text" | "html";
  answer?: any; // HTML/text string for compare, or NewsAnswer for news
  error?: string;
}

interface QueryResponse {
  query: string;
  receivedAt: string;
  results: ModelAnswer[];
}

interface NewsResponse {
  topic: string;
  receivedAt: string;
  newsResults: ModelAnswer[];
}

/** Wraps model-generated HTML in a minimal document for the sandboxed iframe. */
function toSrcDoc(html: string): string {
  return `<!doctype html><html><head><style>
    body { margin: 0; padding: 12px; font-family: system-ui, sans-serif; background-color: transparent; color: inherit; }
  </style></head><body>${html}</body></html>`;
}

// Format raw model name to clean display label
function formatModelLabel(modelName: string): string {
  if (modelName.includes("gpt-oss")) return "GPT-OSS 120B";
  if (modelName.includes("qwen3")) return "Qwen3 Coder 480B";
  if (modelName.includes("glm-4")) return "GLM-4.7 Cloud";
  if (modelName.includes("gemma4")) return "Gemma 4 31B";
  return modelName;
}

// Simple date formatter
function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return dateStr;
  }
}

// Hash-based CSS gradient placeholders for articles lacking image URLs
function getGradientClass(title: string): string {
  const gradients = [
    "from-purple-950/80 via-slate-900/90 to-slate-950/95 border-purple-900/40",
    "from-indigo-950/80 via-slate-900/90 to-slate-950/95 border-indigo-900/40",
    "from-slate-950/80 via-slate-900/90 to-indigo-950/30 border-slate-800/80",
    "from-cyan-950/40 via-slate-900/90 to-slate-950/95 border-cyan-950/50",
  ];
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = title.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % gradients.length;
  return gradients[index] ?? "from-purple-950/80 via-slate-900/90 to-slate-950/95 border-purple-900/40";
}

// Map news articles to a Bento grid layout with row & col spans
function getBentoClasses(index: number): string {
  switch (index) {
    case 0:
      return "lg:col-span-2 lg:row-span-2 md:col-span-2 min-h-[520px]";
    case 1:
      return "lg:col-span-1 lg:row-span-2 md:col-span-1 min-h-[520px]";
    case 2:
      return "lg:col-span-2 lg:row-span-1 md:col-span-2 min-h-[250px]";
    case 5:
      return "lg:col-span-2 lg:row-span-1 md:col-span-2 min-h-[250px]";
    default:
      return "lg:col-span-1 lg:row-span-1 md:col-span-1 min-h-[250px]";
  }
}

export default function Home() {
  const [status, setStatus] = useState<Status>("loading");
  const [mode, setMode] = useState<Mode>("compare");
  const [query, setQuery] = useState("");
  const [liveUi, setLiveUi] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ModelAnswer[] | null>(null);
  
  // Custom API key states
  const [tavilyKey, setTavilyKey] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [activeModelTab, setActiveModelTab] = useState("");

  // Load API key from local storage on mount
  useEffect(() => {
    const savedKey = localStorage.getItem("tavily_api_key");
    if (savedKey) {
      setTavilyKey(savedKey);
    }
  }, []);

  const handleKeyChange = (val: string) => {
    setTavilyKey(val);
    localStorage.setItem("tavily_api_key", val);
  };

  const checkServer = useCallback(async () => {
    setStatus("loading");
    try {
      const res = await fetch(`${SERVER_URL}/api/health`, {
        cache: "no-store",
      });
      setStatus(res.ok ? "online" : "offline");
    } catch {
      setStatus("offline");
    }
  }, []);

  useEffect(() => {
    void checkServer();
  }, [checkServer]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    if (!q || loading) return;

    setLoading(true);
    setError(null);
    setResults(null);

    try {
      const endpoint = mode === "compare" ? "/api/query" : "/api/news";
      const bodyData = mode === "compare" ? { q, liveUi } : { topic: q };
      
      const headers: Record<string, string> = { 
        "content-type": "application/json" 
      };
      
      if (mode === "news" && tavilyKey.trim()) {
        headers["authorization"] = `Bearer ${tavilyKey.trim()}`;
      }

      const res = await fetch(`${SERVER_URL}${endpoint}`, {
        method: "POST",
        headers,
        body: JSON.stringify(bodyData),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? `Request failed (${res.status})`);
      }

      if (mode === "compare") {
        const data = (await res.json()) as QueryResponse;
        setResults(data.results);
      } else {
        const data = (await res.json()) as NewsResponse;
        setResults(data.newsResults);
        
        // Auto select the first model that succeeded
        if (data.newsResults && data.newsResults.length > 0) {
          const firstOk = data.newsResults.find(r => r.ok);
          setActiveModelTab(firstOk ? firstOk.model : (data.newsResults[0]?.model || ""));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  // Parse safety helper for news answer
  const getNewsArticles = (answer: any): NewsArticle[] => {
    if (!answer) return [];
    try {
      const parsed = typeof answer === "string" ? JSON.parse(answer) : answer;
      return parsed.news || [];
    } catch {
      return [];
    }
  };

  return (
    <div className="relative min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center py-12 px-4 md:px-8 overflow-hidden font-sans selection:bg-purple-500/30">
      {/* Glow Effects */}
      <div className="absolute top-[-10%] left-[20%] w-[450px] h-[450px] rounded-full bg-purple-600/10 blur-[80px] pointer-events-none z-0" />
      <div className="absolute bottom-[10%] right-[15%] w-[550px] h-[550px] rounded-full bg-cyan-600/5 blur-[100px] pointer-events-none z-0" />

      {/* Header section */}
      <header className="w-full max-w-6xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-b border-slate-800/80 pb-6 mb-10 z-10">
        <div className="flex flex-col">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-purple-400 via-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            Compario.ai
          </h1>
          <p className="text-sm text-slate-400 mt-2 font-medium">
            Multi-model intelligence query side by side.
          </p>
        </div>

        <div className="flex items-center gap-4 self-stretch md:self-auto justify-between md:justify-end">
          {/* Mode Switcher Tabs */}
          <div className="flex bg-slate-900 border border-slate-800 p-1 rounded-full shadow-inner">
            <button
              className={`px-5 py-2 text-xs font-semibold rounded-full transition-all ${
                mode === "compare"
                  ? "bg-slate-800 text-slate-100 shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              onClick={() => {
                setMode("compare");
                setResults(null);
                setError(null);
              }}
            >
              Compare AI
            </button>
            <button
              className={`px-5 py-2 text-xs font-semibold rounded-full transition-all ${
                mode === "news"
                  ? "bg-slate-800 text-slate-100 shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              onClick={() => {
                setMode("news");
                setResults(null);
                setError(null);
              }}
            >
              Latest News
            </button>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-900/60 border border-slate-800/80 rounded-full text-xs text-slate-300 font-medium">
            <span
              className={`w-2 h-2 rounded-full ${
                status === "online"
                  ? "bg-emerald-500 shadow-[0_0_8px_#10b981]"
                  : status === "offline"
                  ? "bg-red-500 shadow-[0_0_8px_#ef4444]"
                  : "bg-amber-500 animate-pulse shadow-[0_0_8px_#f59e0b]"
              }`}
              aria-hidden
            />
            <span>
              Server: <strong>{status}</strong>
            </span>
          </div>
        </div>
      </header>

      {/* Main Search Panel */}
      <main className="w-full max-w-6xl flex flex-col gap-10 z-10">
        <section className="bg-slate-900/60 border border-slate-850 backdrop-blur-md p-6 rounded-2xl shadow-xl flex flex-col gap-4">
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
              <div className="relative flex-1 flex items-center">
                <span className="absolute left-4 text-slate-400 pointer-events-none">
                  {mode === "compare" ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"></path><path d="M18 14h-8M15 18h-5M10 6h8v4h-8V6Z"></path></svg>
                  )}
                </span>
                <Input
                  className="w-full pl-12 pr-4 py-6 bg-slate-950 border-slate-800 text-slate-100 rounded-xl focus-visible:ring-purple-500/30 focus-visible:border-purple-500 text-sm md:text-base placeholder:text-slate-500 transition-all"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    mode === "compare"
                      ? "Ask anything — e.g. Compare tea vs coffee"
                      : "Enter a news topic — e.g. OpenAI GPT-5 release, Space X Starship launch"
                  }
                  disabled={loading}
                />
              </div>

              {mode === "news" && (
                <Button
                  type="button"
                  variant="outline"
                  className={`py-6 px-4 rounded-xl border-slate-850 hover:bg-slate-800/40 text-slate-300 transition-all ${
                    showSettings ? "border-purple-500 bg-purple-500/5 text-purple-400" : ""
                  }`}
                  onClick={() => setShowSettings(!showSettings)}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"></path></svg>
                </Button>
              )}

              <Button
                type="submit"
                className="py-6 px-8 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600 text-white font-semibold transition-all shadow-[0_4px_20px_rgba(168,85,247,0.25)] hover:shadow-[0_4px_24px_rgba(168,85,247,0.35)] disabled:opacity-50 flex items-center justify-center gap-2"
                disabled={loading || query.trim().length === 0}
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    Processing
                  </>
                ) : mode === "compare" ? (
                  "Compare"
                ) : (
                  "Get News"
                )}
              </Button>
            </div>

            {/* Custom Tavily Key settings drawer */}
            {mode === "news" && showSettings && (
              <div className="bg-slate-950/80 border border-slate-850 p-5 rounded-xl flex flex-col gap-3 animate-in fade-in slide-in-from-top-3 duration-200">
                <label htmlFor="tavily-key-input" className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                  Tavily API Key (Optional)
                </label>
                <Input
                  id="tavily-key-input"
                  type="password"
                  className="bg-slate-900 border-slate-800 text-xs font-mono py-5 focus-visible:ring-indigo-500/20 text-slate-200"
                  placeholder="tvly-YOUR_KEY"
                  value={tavilyKey}
                  onChange={(e) => handleKeyChange(e.target.value)}
                />
                <span className="text-slate-500 text-[11px] leading-relaxed">
                  Provide your personal key to avoid server-wide query caps. Get one at{" "}
                  <a
                    href="https://tavily.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-400 hover:text-indigo-300 underline font-medium"
                  >
                    tavily.com
                  </a>. Stored securely on your device.
                </span>
              </div>
            )}

            {mode === "compare" && (
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <input
                  type="checkbox"
                  id="live-ui-check"
                  className="w-4 h-4 rounded border-slate-800 bg-slate-950 accent-purple-500 focus:ring-0"
                  checked={liveUi}
                  onChange={(e) => setLiveUi(e.target.checked)}
                  disabled={loading}
                />
                <label htmlFor="live-ui-check" className="cursor-pointer select-none hover:text-slate-350">
                  Enable Live UI renderer (generates structured HTML cards instead of plaintext)
                </label>
              </div>
            )}
          </form>
        </section>

        {/* Loading / Status Info */}
        {loading && (
          <div className="flex items-center gap-3 px-5 py-4 bg-indigo-500/5 border border-indigo-500/15 rounded-xl text-sm text-indigo-300 font-medium animate-pulse">
            <span className="w-4 h-4 border-2 border-indigo-400/20 border-t-indigo-400 rounded-full animate-spin" />
            <span>
              {mode === "compare"
                ? "Querying all models in parallel — slowest model sets the pace…"
                : "Gathering news summaries across models..."}
            </span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-3 px-5 py-4 bg-red-500/5 border border-red-500/25 text-red-400 rounded-xl text-sm font-medium">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            <span>{error}</span>
          </div>
        )}

        {/* RESULTS AREA */}

        {/* 1. COMPARE MODE: Side-by-Side Cards Grid */}
        {mode === "compare" && (
          <section className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-6 w-full">
            {loading && !results && (
              Array.from({ length: 4 }).map((_, idx) => (
                <Card key={idx} className="bg-slate-900/40 border-slate-800/80 animate-pulse h-[350px] flex flex-col">
                  <CardHeader className="border-b border-slate-850 pb-4">
                    <div className="h-5 w-1/3 bg-slate-800 rounded" />
                  </CardHeader>
                  <CardContent className="p-5 flex-1 flex flex-col gap-3">
                    <div className="h-3 w-full bg-slate-800 rounded" />
                    <div className="h-3 w-full bg-slate-800 rounded" />
                    <div className="h-3 w-2/3 bg-slate-800 rounded" />
                  </CardContent>
                </Card>
              ))
            )}

            {results &&
              results.map((result) => (
                <Card key={result.model} className="bg-slate-900/40 border-slate-850 hover:border-slate-800 transition-all flex flex-col overflow-hidden shadow-lg group">
                  <CardHeader className="bg-slate-900/60 border-b border-slate-850 py-4 px-5 flex flex-row items-center justify-between gap-3">
                    <CardTitle className="text-sm font-bold font-mono text-slate-200">
                      {formatModelLabel(result.model)}
                    </CardTitle>
                    <Badge
                      className={`${
                        result.ok
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                          : "bg-red-500/10 text-red-400 border-red-500/20"
                      } text-[10px] uppercase font-bold py-0.5 px-2 rounded-full border`}
                    >
                      {result.ok ? (result.format ?? "text") : "failed"}
                    </Badge>
                  </CardHeader>

                  <CardContent className="p-0 flex-1 flex flex-col">
                    {result.ok ? (
                      result.format === "html" ? (
                        <iframe
                          className="w-full h-[400px] border-0 bg-transparent"
                          sandbox=""
                          srcDoc={toSrcDoc(result.answer ?? "")}
                          title={`Output from ${result.model}`}
                        />
                      ) : (
                        <p className="p-5 text-sm text-slate-300 leading-relaxed whitespace-pre-wrap flex-1">
                          {result.answer}
                        </p>
                      )
                    ) : (
                      <p className="p-5 text-xs text-red-400 leading-relaxed font-mono">
                        {result.error}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
          </section>
        )}

        {/* 2. NEWS MODE: Clean UX tab switcher with vertical feed */}
        {mode === "news" && (
          <div className="w-full">
            {loading && !results && (
              <div className="w-full max-w-4xl mx-auto flex flex-col gap-6">
                <div className="h-10 w-full md:w-[450px] bg-slate-900 rounded-lg animate-pulse self-center" />
                <Card className="bg-slate-900/40 border-slate-850 animate-pulse p-6 flex flex-col gap-4">
                  <div className="h-4 w-1/4 bg-slate-800 rounded" />
                  <div className="h-6 w-3/4 bg-slate-800 rounded" />
                  <div className="h-3 w-full bg-slate-800 rounded" />
                  <div className="h-3 w-full bg-slate-800 rounded" />
                </Card>
              </div>
            )}

            {results && (
              <Tabs
                value={activeModelTab}
                onValueChange={setActiveModelTab}
                className="w-full flex flex-col items-center gap-8"
              >
                {/* Horizontal Tab Bar for Models */}
                <TabsList className="bg-slate-900 border border-slate-850 p-1.5 rounded-xl flex flex-wrap w-fit max-w-full">
                  {results.map((result) => (
                    <TabsTrigger
                      key={result.model}
                      value={result.model}
                      className="px-5 py-2.5 text-xs font-bold rounded-lg transition-all data-[state=active]:bg-slate-800 data-[state=active]:text-slate-100 data-[state=active]:shadow-md hover:text-slate-200"
                    >
                      {formatModelLabel(result.model)}
                      {!result.ok && (
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 ml-1.5" />
                      )}
                    </TabsTrigger>
                  ))}
                </TabsList>

                {/* Tab content showing the News feed for selected model */}
                {results.map((result) => {
                  const articles = getNewsArticles(result.answer);
                  
                  return (
                    <TabsContent
                      key={result.model}
                      value={result.model}
                      className="w-full max-w-6xl flex flex-col gap-6 outline-none"
                    >
                      {!result.ok ? (
                        <Card className="bg-red-950/15 border-red-900/30 p-6 flex flex-col gap-3">
                          <h3 className="text-red-400 font-bold text-base flex items-center gap-2">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                            Model Failed to Fetch News
                          </h3>
                          <p className="text-xs text-red-300 font-mono leading-relaxed bg-red-950/20 p-4 rounded-lg border border-red-900/20">
                            {result.error}
                          </p>
                        </Card>
                      ) : articles.length > 0 ? (
                        <div className="flex flex-col gap-6 w-full">
                          <div className="text-xs text-slate-400 font-medium px-1 flex justify-between">
                            <span>Fetched real-time articles</span>
                            <span>Model source: <strong className="font-mono text-slate-300">{result.model}</strong></span>
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full lg:auto-rows-[260px] md:auto-rows-[auto]">
                            {articles.map((article, idx) => {
                              // 1. Featured Article (Index 0): Large 2x2 Bento Box
                              if (idx === 0) {
                                return (
                                  <Card
                                    key={idx}
                                    className={`${getBentoClasses(idx)} relative flex flex-col justify-end overflow-hidden border-slate-800 bg-slate-950 transition-all duration-300 shadow-xl group`}
                                  >
                                    {article.imageUrl ? (
                                      <img
                                        src={article.imageUrl}
                                        alt={article.title}
                                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                                        onError={(e) => {
                                          e.currentTarget.style.display = 'none';
                                        }}
                                      />
                                    ) : (
                                      <div className={`absolute inset-0 bg-gradient-to-br ${getGradientClass(article.title)} opacity-60`} />
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-transparent z-10" />
                                    <div className="relative z-20 p-6 flex flex-col gap-3">
                                      <div className="flex items-center gap-3">
                                        <Badge className="bg-purple-500/90 hover:bg-purple-500 text-white font-bold text-[10px] tracking-wide uppercase rounded">
                                          {article.publisher}
                                        </Badge>
                                        <span className="text-[11px] text-slate-300 font-medium">
                                          {formatDate(article.publishedAt)}
                                        </span>
                                      </div>
                                      <a href={article.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                        <h3 className="text-xl md:text-2xl font-black text-white leading-tight group-hover:text-purple-300 transition-colors">
                                          {article.title}
                                        </h3>
                                      </a>
                                      <p className="text-xs md:text-sm text-slate-300 line-clamp-3 font-normal leading-relaxed">
                                        {article.description}
                                      </p>
                                      <a
                                        href={article.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-xs font-bold text-purple-400 hover:text-purple-300 transition-colors flex items-center gap-1.5 mt-1 group/link"
                                      >
                                        Read Full Article
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="transform transition-transform group-hover/link:translate-x-1"><polyline points="9 18 15 12 9 6"></polyline></svg>
                                      </a>
                                    </div>
                                  </Card>
                                );
                              }

                              // 2. Tall Article (Index 1): Vertical 1x2 Bento Box
                              if (idx === 1) {
                                return (
                                  <Card
                                    key={idx}
                                    className={`${getBentoClasses(idx)} flex flex-col overflow-hidden border-slate-850 hover:border-slate-800 bg-slate-900/40 hover:bg-slate-900/50 transition-all duration-300 shadow-md group`}
                                  >
                                    <div className="h-48 relative w-full overflow-hidden shrink-0 border-b border-slate-850/40">
                                      {article.imageUrl ? (
                                        <img
                                          src={article.imageUrl}
                                          alt={article.title}
                                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                          onError={(e) => {
                                            e.currentTarget.style.display = 'none';
                                          }}
                                        />
                                      ) : (
                                        <div className={`w-full h-full bg-gradient-to-br ${getGradientClass(article.title)} opacity-40`} />
                                      )}
                                    </div>
                                    <CardHeader className="py-3 px-5 flex flex-row items-center justify-between gap-4 border-b border-slate-850/40 shrink-0">
                                      <Badge className="bg-indigo-500/10 hover:bg-indigo-500/15 text-indigo-400 border-indigo-550/20 py-0.5 px-2 rounded font-bold text-[9px] uppercase">
                                        {article.publisher}
                                      </Badge>
                                      <span className="text-[10px] text-slate-500 font-medium">
                                        {formatDate(article.publishedAt)}
                                      </span>
                                    </CardHeader>
                                    <CardContent className="p-5 flex-1 flex flex-col gap-2 overflow-hidden justify-between">
                                      <div className="flex flex-col gap-2">
                                        <a href={article.url} target="_blank" rel="noopener noreferrer" className="hover:text-purple-400 transition-colors">
                                          <h3 className="text-sm font-bold text-slate-100 group-hover:text-purple-400 transition-colors leading-snug line-clamp-3">
                                            {article.title}
                                          </h3>
                                        </a>
                                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-6 font-normal">
                                          {article.description}
                                        </p>
                                      </div>
                                      <a
                                        href={article.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[11px] font-bold text-indigo-400 hover:text-purple-400 transition-colors flex items-center gap-1.5 mt-2 group/link shrink-0"
                                      >
                                        Read Full Article
                                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="transform transition-transform group-hover/link:translate-x-1"><polyline points="9 18 15 12 9 6"></polyline></svg>
                                      </a>
                                    </CardContent>
                                  </Card>
                                );
                              }

                              // 3. Wide Articles (Indexes 2 and 5): Horizontal 2x1 Bento Box
                              if (idx === 2 || idx === 5) {
                                return (
                                  <Card
                                    key={idx}
                                    className={`${getBentoClasses(idx)} flex flex-row overflow-hidden border-slate-850 hover:border-slate-800 bg-slate-900/40 hover:bg-slate-900/50 transition-all duration-300 shadow-md group`}
                                  >
                                    <div className="hidden sm:block w-1/3 relative h-full overflow-hidden shrink-0 border-r border-slate-850/40">
                                      {article.imageUrl ? (
                                        <img
                                          src={article.imageUrl}
                                          alt={article.title}
                                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                          onError={(e) => {
                                            e.currentTarget.style.display = 'none';
                                          }}
                                        />
                                      ) : (
                                        <div className={`w-full h-full bg-gradient-to-br ${getGradientClass(article.title)} opacity-40`} />
                                      )}
                                    </div>
                                    <div className="flex-1 flex flex-col justify-between p-5 overflow-hidden">
                                      <div className="flex flex-col gap-2">
                                        <div className="flex items-center justify-between gap-3">
                                          <Badge className="bg-indigo-500/10 hover:bg-indigo-500/15 text-indigo-400 border-indigo-550/20 py-0.5 px-2 rounded font-bold text-[9px] uppercase">
                                            {article.publisher}
                                          </Badge>
                                          <span className="text-[10px] text-slate-500 font-medium">
                                            {formatDate(article.publishedAt)}
                                          </span>
                                        </div>
                                        <a href={article.url} target="_blank" rel="noopener noreferrer" className="hover:text-purple-400 transition-colors">
                                          <h3 className="text-sm font-bold text-slate-100 group-hover:text-purple-400 transition-colors leading-snug line-clamp-2">
                                            {article.title}
                                          </h3>
                                        </a>
                                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-3 font-normal">
                                          {article.description}
                                        </p>
                                      </div>
                                      <a
                                        href={article.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[11px] font-bold text-indigo-400 hover:text-purple-400 transition-colors flex items-center gap-1.5 mt-2 group/link shrink-0"
                                      >
                                        Read Full Article
                                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="transform transition-transform group-hover/link:translate-x-1"><polyline points="9 18 15 12 9 6"></polyline></svg>
                                      </a>
                                    </div>
                                  </Card>
                                );
                              }

                              // 4. Standard Articles (Indexes 3, 4, 6+): Grid 1x1 Bento Box
                              return (
                                <Card
                                  key={idx}
                                  className={`${getBentoClasses(idx)} flex flex-col overflow-hidden border-slate-850 hover:border-slate-800 bg-slate-900/40 hover:bg-slate-900/50 transition-all duration-300 shadow-md group`}
                                >
                                  <div className="h-28 relative w-full overflow-hidden shrink-0 border-b border-slate-850/40">
                                    {article.imageUrl ? (
                                      <img
                                        src={article.imageUrl}
                                        alt={article.title}
                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                        onError={(e) => {
                                          e.currentTarget.style.display = 'none';
                                        }}
                                      />
                                    ) : (
                                      <div className={`w-full h-full bg-gradient-to-br ${getGradientClass(article.title)} opacity-45`} />
                                    )}
                                  </div>
                                  <div className="flex-1 p-4 flex flex-col justify-between overflow-hidden">
                                    <div className="flex flex-col gap-1.5">
                                      <div className="flex items-center justify-between gap-3">
                                        <Badge className="bg-indigo-500/10 hover:bg-indigo-500/15 text-indigo-400 border-indigo-550/20 py-0.5 px-2 rounded font-bold text-[9px] uppercase">
                                          {article.publisher}
                                        </Badge>
                                        <span className="text-[10px] text-slate-500 font-medium">
                                          {formatDate(article.publishedAt)}
                                        </span>
                                      </div>
                                      <a href={article.url} target="_blank" rel="noopener noreferrer" className="hover:text-purple-400 transition-colors">
                                        <h3 className="text-xs md:text-sm font-bold text-slate-100 group-hover:text-purple-400 transition-colors leading-snug line-clamp-3">
                                          {article.title}
                                        </h3>
                                      </a>
                                    </div>
                                    <a
                                      href={article.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[10px] font-bold text-indigo-400 hover:text-purple-400 transition-colors flex items-center gap-1 group/link mt-2 shrink-0"
                                    >
                                      Read Story
                                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="transform transition-transform group-hover/link:translate-x-1"><polyline points="9 18 15 12 9 6"></polyline></svg>
                                    </a>
                                  </div>
                                </Card>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <Card className="bg-slate-900/40 border-slate-850 p-10 flex flex-col items-center justify-center text-center">
                          <p className="text-sm text-slate-400 font-medium">
                            No articles were successfully retrieved or parsed for this model.
                          </p>
                        </Card>
                      )}
                    </TabsContent>
                  );
                })}
              </Tabs>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
