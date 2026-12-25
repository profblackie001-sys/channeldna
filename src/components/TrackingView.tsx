import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Download,
  Flame,
  Link2,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  ChannelAnalysisResult,
  NextVideoPack,
  OutlierAlert,
  TrackedChannel,
} from '../types';
import { authFetch } from '../utils/authFetch';
import { useSubscription } from '../context/SubscriptionContext';

interface TrackingViewProps {
  savedAnalyses?: ChannelAnalysisResult[];
  onAnalyzeNew: () => void;
}

function fmtNum(n: number | null | undefined): string {
  if (n === null || n === undefined) return 'hidden';
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return n.toLocaleString();
}

function Delta({ current, previous }: { current: number | null; previous?: number | null }) {
  if (current === null || previous === null || previous === undefined) return null;
  const diff = current - previous;
  if (diff === 0) return <span className="text-[#8F8F98]">±0</span>;
  const up = diff > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 font-semibold ${up ? 'text-emerald-400' : 'text-rose-400'}`}>
      {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {up ? '+' : ''}
      {fmtNum(diff)}
    </span>
  );
}

export const TrackingView: React.FC<TrackingViewProps> = ({ savedAnalyses = [], onAnalyzeNew }) => {
  const { subscription, isPaid, openPricingModal } = useSubscription();
  const tier = subscription?.tier || 'free';

  const [channels, setChannels] = useState<TrackedChannel[]>([]);
  const [limit, setLimit] = useState(1);
  const [alerts, setAlerts] = useState<OutlierAlert[]>([]);
  const [packs, setPacks] = useState<NextVideoPack[]>([]);
  const [packsPerDay, setPacksPerDay] = useState(0);
  const [input, setInput] = useState('');
  const [selectedAnalysisId, setSelectedAnalysisId] = useState('');
  const [expandedPackId, setExpandedPackId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedPackId, setCopiedPackId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const unread = alerts.filter((a) => !a.readAt).length;

  const loadAll = useCallback(async () => {
    try {
      const [chRes, alRes, pkRes] = await Promise.all([
        authFetch('/api/tracking/channels'),
        authFetch('/api/tracking/alerts'),
        authFetch('/api/packs'),
      ]);
      if (chRes.ok) {
        const data = await chRes.json();
        setChannels(data.channels || []);
        setLimit(data.limit ?? 1);
      }
      if (alRes.ok) setAlerts((await alRes.json()).alerts || []);
      if (pkRes.ok) {
        const data = await pkRes.json();
        setPacks(data.packs || []);
        setPacksPerDay(data.packsPerDay ?? 0);
      }
    } catch {
      setError('Could not load tracking data. Check your connection and refresh.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedAnalysisId && savedAnalyses.length > 0) {
      setSelectedAnalysisId(savedAnalyses[0].channel.id);
    }
  }, [savedAnalyses, selectedAnalysisId]);

  const handleError = async (res: Response, fallback: string) => {
    const data = await res.json().catch(() => ({}));
    if (res.status === 402) {
      setError(data.error || fallback);
      openPricingModal(data.requiredTier || 'creator');
    } else {
      setError(data.error || fallback);
    }
  };

  const addChannel = async () => {
    if (!input.trim() || busy) return;
    setBusy('add');
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/tracking/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: input.trim() }),
      });
      if (!res.ok) return handleError(res, 'Failed to track channel.');
      const data = await res.json();
      setInput('');
      setNotice(
        data.alreadyTracked
          ? `${data.channel.handle} is already tracked.`
          : `Now tracking ${data.channel.handle}${data.newAlerts?.length ? ` — ${data.newAlerts.length} outlier alert(s) found!` : '.'}`
      );
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const refreshChannel = async (channelId: string) => {
    setBusy(`refresh:${channelId}`);
    setError(null);
    try {
      const res = await authFetch(`/api/tracking/channels/${channelId}/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: isPaid }),
      });
      if (!res.ok) return handleError(res, 'Failed to refresh channel.');
      const data = await res.json();
      setNotice(
        data.fetched
          ? `Refreshed ${data.channel.handle}${data.newAlerts?.length ? ` — ${data.newAlerts.length} new outlier alert(s)!` : '.'}`
          : `${data.channel.handle} snapshot is fresh (under 6h old). Paid plans can force-refresh.`
      );
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const untrack = async (channelId: string) => {
    setBusy(`untrack:${channelId}`);
    try {
      await authFetch(`/api/tracking/channels/${channelId}`, { method: 'DELETE' });
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const markRead = async (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, readAt: new Date().toISOString() } : a))
    );
    await authFetch(`/api/tracking/alerts/${encodeURIComponent(alertId)}/read`, { method: 'POST' }).catch(
      () => null
    );
  };

  const markAllRead = async () => {
    setAlerts((prev) => prev.map((a) => ({ ...a, readAt: a.readAt || new Date().toISOString() })));
    await authFetch('/api/tracking/alerts/read-all', { method: 'POST' }).catch(() => null);
  };

  const generatePack = async () => {
    const analysis = savedAnalyses.find((a) => a.channel.id === selectedAnalysisId);
    if (!analysis || busy) return;
    if (!isPaid) {
      openPricingModal('creator');
      return;
    }
    setBusy('pack');
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/packs/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysis }),
      });
      if (!res.ok) return handleError(res, 'Failed to generate pack.');
      const data = await res.json();
      setNotice(`Pack generated for ${data.pack.channelHandle} — ${data.remainingToday} left today.`);
      setExpandedPackId(data.pack.id);
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const exportPack = async (pack: NextVideoPack) => {
    const res = await authFetch(`/api/packs/${pack.id}/export`);
    if (!res.ok) return handleError(res, 'Export failed.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `channeldna-next-10-${pack.channelHandle.replace('@', '')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sharePack = async (pack: NextVideoPack) => {
    const res = await authFetch(`/api/packs/${pack.id}/share`, { method: 'POST' });
    if (!res.ok) return handleError(res, 'Could not create share link.');
    const data = await res.json();
    const full = `${window.location.origin}${data.sharePath}`;
    await navigator.clipboard.writeText(full).catch(() => null);
    setCopiedPackId(pack.id);
    setNotice('Share link copied — anyone with it can read this pack. Revoke anytime.');
    setTimeout(() => setCopiedPackId(null), 2500);
    await loadAll();
  };

  const revokeShare = async (pack: NextVideoPack) => {
    await authFetch(`/api/packs/${pack.id}/share`, { method: 'DELETE' }).catch(() => null);
    setNotice('Share link revoked.');
    await loadAll();
  };

  return (
    <div id="tracking-view" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-12 w-full">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA] flex items-center gap-2">
          Competitor Tracking
          {unread > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#E03131] text-white">
              {unread} new
            </span>
          )}
        </h1>
        <p className="text-sm text-[#A8A8B0] mt-1">
          Track competitor channels, get alerted when a video breaks out (3× their median views),
          and turn any analysis into a Next-10-Videos pack.
        </p>
      </div>

      {error && (
        <div className="bg-rose-950/60 border border-rose-500/30 text-rose-200 text-xs rounded-xl px-4 py-2.5">
          {error}
        </div>
      )}
      {notice && (
        <div className="bg-emerald-950/60 border border-emerald-500/30 text-emerald-200 text-xs rounded-xl px-4 py-2.5">
          {notice}
        </div>
      )}

      {/* Tracked channels */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#FAFAFA]">
            Tracked channels{' '}
            <span className="text-xs font-normal text-[#8F8F98]">
              {channels.length} of {limit} · {tier}
            </span>
          </h2>
          <div className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void addChannel()}
              placeholder="youtube.com/@handle or @handle"
              className="px-3 py-2.5 min-h-11 rounded-xl text-base sm:text-sm bg-[#101012] border border-white/[0.12] text-[#FAFAFA] placeholder:text-[#8F8F98] focus:outline-none focus:border-white/[0.1] w-56"
            />
            <button
              onClick={() => void addChannel()}
              disabled={busy === 'add' || !input.trim()}
              className="px-4 py-2.5 min-h-11 rounded-xl text-sm font-semibold text-white bg-[#5E6AD2] hover:bg-[#4C58B8] disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {busy === 'add' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Track
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-[#A8A8B0]">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        ) : channels.length === 0 ? (
          <div className="border border-white/[0.08] border-dashed rounded-2xl px-6 py-14 text-center">
            <p className="text-base font-medium text-[#FAFAFA]">No competitors tracked yet</p>
            <p className="text-sm text-[#A8A8B0] mt-1.5 max-w-md mx-auto">
              Paste a channel URL or @handle above — we snapshot their stats and latest
              videos, then watch for breakouts.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {channels.map((ch) => (
              <div key={ch.channelId} className="bg-[#141416] border border-white/[0.08] rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {ch.avatarUrl ? (
                      <img src={ch.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="w-9 h-9 rounded-full bg-white/[0.04] flex items-center justify-center text-xs font-bold text-[#9BA3E8]">
                        {ch.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-[#FAFAFA] truncate">{ch.name}</h4>
                      <span className="text-xs font-normal text-[#8F8F98]">{ch.handle}</span>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() => void refreshChannel(ch.channelId)}
                      disabled={busy === `refresh:${ch.channelId}`}
                      title={isPaid ? 'Force refresh now' : 'Refresh (snapshot reused if under 6h old)'}
                      className="p-2 rounded-lg text-[#A8A8B0] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-4 h-4 ${busy === `refresh:${ch.channelId}` ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      onClick={() => void untrack(ch.channelId)}
                      title="Stop tracking"
                      className="p-2 rounded-lg text-[#A8A8B0] hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 bg-[#101012] rounded-xl border border-white/[0.04]">
                    <div className="text-sm font-bold text-[#FAFAFA]">{fmtNum(ch.snapshot.subscriberCount)}</div>
                    <div className="text-xs text-[#8F8F98] uppercase tracking-wide">Subs</div>
                    <div className="text-xs">
                      <Delta current={ch.snapshot.subscriberCount} previous={ch.previousSnapshot?.subscriberCount} />
                    </div>
                  </div>
                  <div className="p-2 bg-[#101012] rounded-xl border border-white/[0.04]">
                    <div className="text-sm font-bold text-[#FAFAFA]">{fmtNum(ch.snapshot.totalViewCount)}</div>
                    <div className="text-xs text-[#8F8F98] uppercase tracking-wide">Views</div>
                    <div className="text-xs">
                      <Delta current={ch.snapshot.totalViewCount} previous={ch.previousSnapshot?.totalViewCount} />
                    </div>
                  </div>
                  <div className="p-2 bg-[#101012] rounded-xl border border-white/[0.04]">
                    <div className="text-sm font-bold text-[#FAFAFA]">{fmtNum(ch.snapshot.videoCount)}</div>
                    <div className="text-xs text-[#8F8F98] uppercase tracking-wide">Videos</div>
                    <div className="text-xs">
                      <Delta current={ch.snapshot.videoCount} previous={ch.previousSnapshot?.videoCount} />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {ch.snapshot.videos.slice(0, 3).map((v) => (
                    <a
                      key={v.id}
                      href={v.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 text-xs hover:bg-white/[0.03] rounded-lg px-2 py-1.5 -mx-2 transition-colors"
                    >
                      <span className="text-[#E4E4E7] truncate">{v.title}</span>
                      <span className="font-mono text-[#A8A8B0] shrink-0">{fmtNum(v.viewCount)} views</span>
                    </a>
                  ))}
                </div>
                <p className="text-xs font-normal text-[#8F8F98]">
                  Checked {new Date(ch.lastCheckedAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Outlier alerts */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#FAFAFA] flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-400" /> Outlier alerts
            {unread > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#E03131] text-white">{unread}</span>
            )}
          </h2>
          {unread > 0 && (
            <button onClick={() => void markAllRead()} className="text-xs font-semibold text-[#9BA3E8] hover:text-white cursor-pointer">
              Mark all read
            </button>
          )}
        </div>
        {alerts.length === 0 ? (
          <div className="bg-[#141416] border border-white/[0.08] border-dashed rounded-2xl p-8 text-center text-sm text-[#A8A8B0]">
            No breakouts detected yet. When a tracked channel posts a video at 3× its median
            views, it lands here.
          </div>
        ) : (
          <div className="space-y-2">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`flex items-center gap-3 bg-[#141416] border rounded-2xl p-3.5 ${
                  alert.readAt ? 'border-white/[0.06] opacity-70' : 'border-amber-500/30'
                }`}
              >
                <img src={alert.thumbnailUrl} alt="" className="w-24 h-14 rounded-lg object-cover shrink-0 hidden sm:block" referrerPolicy="no-referrer" />
                <div className="min-w-0 flex-1">
                  <a href={alert.videoUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[#FAFAFA] hover:text-[#9BA3E8] line-clamp-1">
                    {alert.videoTitle}
                  </a>
                  <p className="text-xs text-[#A8A8B0] mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <Flame className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="font-bold text-emerald-400">{alert.multiplier}× median</span>
                    <span>
                      {alert.channelHandle} · {fmtNum(alert.viewCount)} views vs {fmtNum(alert.baselineMedianViews)} median ·{' '}
                      {new Date(alert.detectedAt).toLocaleDateString()}
                    </span>
                  </p>
                </div>
                {!alert.readAt && (
                  <button
                    onClick={() => void markRead(alert.id)}
                    className="shrink-0 px-3 py-2 min-h-10 rounded-lg text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] text-[#E4E4E7] transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Next-10-Videos packs */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-[#FAFAFA] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#9BA3E8]" /> Next-10-Videos packs
          <span className="text-xs font-normal text-[#8F8F98]">
            {isPaid ? `${packsPerDay}/day on ${tier.toUpperCase()}` : 'Creator & Pro'}
          </span>
        </h2>

        <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-5 space-y-3">
          <p className="text-sm text-[#A8A8B0]">
            Pick an analyzed channel and generate 10 ready-to-produce video ideas — titles, hooks,
            thumbnail briefs and outlines, built from its proven formats.
          </p>
          {savedAnalyses.length === 0 ? (
            <button
              onClick={onAnalyzeNew}
              className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-[#E03131] hover:bg-[#C92A2A] transition-all cursor-pointer"
            >
              Analyze a channel first
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={selectedAnalysisId}
                onChange={(e) => setSelectedAnalysisId(e.target.value)}
                className="px-3 py-2.5 min-h-11 rounded-xl text-base sm:text-sm bg-[#101012] border border-white/[0.12] text-[#FAFAFA] focus:outline-none focus:border-white/[0.1] flex-1"
              >
                {savedAnalyses.map((a) => (
                  <option key={a.channel.id} value={a.channel.id}>
                    {a.channel.name} ({a.channel.handle})
                  </option>
                ))}
              </select>
              <button
                onClick={() => void generatePack()}
                disabled={busy === 'pack'}
                className="px-4 py-2.5 min-h-11 rounded-xl text-sm font-semibold text-white bg-[#5E6AD2] hover:bg-[#4C58B8] disabled:opacity-50 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {busy === 'pack' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPaid ? (
                  <Sparkles className="w-4 h-4" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                {busy === 'pack' ? 'Generating…' : isPaid ? 'Generate pack' : 'Unlock with Creator'}
              </button>
            </div>
          )}
          {!isPaid && (
            <p className="text-xs text-[#8F8F98]">
              Preview: each pack contains 10 ideas with 3 title options, a first-3-seconds hook, a
              thumbnail brief, script beats and why it fits the channel's proven formats.
            </p>
          )}
        </div>

        {packs.length > 0 && (
          <div className="space-y-3">
            {packs.map((pack) => {
              const expanded = expandedPackId === pack.id;
              return (
                <div key={pack.id} className="bg-[#141416] border border-white/[0.08] rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-[#FAFAFA]">
                        {pack.channelName} <span className="font-mono text-xs text-[#8F8F98]">{pack.channelHandle}</span>
                      </h4>
                      <p className="text-xs text-[#8F8F98]">
                        {pack.ideas.length} ideas · {new Date(pack.createdAt).toLocaleString()}
                        {pack.shareToken ? ' · share link active' : ''}
                      </p>
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                      <button
                        onClick={() => setExpandedPackId(expanded ? null : pack.id)}
                        className="px-3 py-2 min-h-10 rounded-lg text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] text-[#E4E4E7] cursor-pointer"
                      >
                        {expanded ? 'Hide ideas' : 'View ideas'}
                      </button>
                      <button
                        onClick={() => void exportPack(pack)}
                        className="px-3 py-2 min-h-10 rounded-lg text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] text-[#E4E4E7] cursor-pointer flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> Markdown
                      </button>
                      <button
                        onClick={() => void sharePack(pack)}
                        className="px-3 py-2 min-h-10 rounded-lg text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] text-[#E4E4E7] cursor-pointer flex items-center gap-1"
                      >
                        {copiedPackId === pack.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
                        {copiedPackId === pack.id ? 'Copied' : 'Share'}
                      </button>
                      {pack.shareToken && (
                        <button
                          onClick={() => void revokeShare(pack)}
                          className="px-3 py-2 min-h-10 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer flex items-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" /> Revoke link
                        </button>
                      )}
                    </div>
                  </div>
                  {expanded && (
                    <ol className="space-y-4 pt-1">
                      {pack.ideas.map((idea, i) => (
                        <li key={i} className="p-4 bg-[#101012] rounded-xl border border-white/[0.05] space-y-2">
                          <h5 className="text-sm font-bold text-[#FAFAFA]">
                            {i + 1}. {idea.titleOptions[0]}
                          </h5>
                          {idea.titleOptions.length > 1 && (
                            <p className="text-xs text-[#A8A8B0]">
                              Alt titles: {idea.titleOptions.slice(1).join(' · ')}
                            </p>
                          )}
                          {idea.hook && (
                            <p className="text-xs text-[#E4E4E7]">
                              <span className="font-semibold text-[#9BA3E8]">Hook:</span> {idea.hook}
                            </p>
                          )}
                          {(idea.thumbnailText || idea.thumbnailVisual) && (
                            <p className="text-xs text-[#E4E4E7]">
                              <span className="font-semibold text-[#9BA3E8]">Thumbnail:</span> “{idea.thumbnailText}” — {idea.thumbnailVisual}
                            </p>
                          )}
                          {idea.outline.length > 0 && (
                            <ol className="text-xs text-[#A8A8B0] list-decimal list-inside space-y-0.5">
                              {idea.outline.map((beat, j) => (
                                <li key={j}>{beat}</li>
                              ))}
                            </ol>
                          )}
                          {idea.whyItFits && (
                            <p className="text-xs text-[#A8A8B0]">
                              <span className="font-semibold text-emerald-400">Why it fits:</span> {idea.whyItFits}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
