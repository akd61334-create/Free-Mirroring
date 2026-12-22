import { useEffect, useRef } from 'react';
import {
  AlertCircle,
  Cast,
  Check,
  ChevronRight,
  Loader2,
  Lock,
  Monitor,
  PlugZap,
  Radar,
  RefreshCw,
  ScreenShare,
  ScreenShareOff,
  Smartphone,
  Square,
  Unplug,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  DiscoveredPeer,
  LinkStatus,
  PartBSettings,
} from '../types/mirror';
import { getTransportLabel } from '../hooks/useMirrorLink';

interface PartBPanelProps {
  role: 'receiving' | 'sending';
  compact?: boolean;
  standalone?: boolean;
  status: LinkStatus;
  settings: PartBSettings;
  discoveredPeers: DiscoveredPeer[];
  connectedPeer: DiscoveredPeer | null;
  connectingPeerId: string | null;
  elapsedSeconds: number;
  captureStream: MediaStream | null;
  captureError: string | null;
  isCapturingScreen: boolean;
  isAudioLive: boolean;
  audioBars: number[];
  peerDisplayName: string;
  onStartScan: () => void;
  onStopScan: () => void;
  onSelectPeer: (peer: DiscoveredPeer) => void;
  onTestPair: () => void;
  onDisconnect: () => void;
  onStartScreenShare: () => void;
  onStopScreenShare: () => void;
  onToggleAudioOutput: (next: boolean) => void;
  onToggleVisibleOffline: (next: boolean) => void;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PartBPanel({
  role,
  compact = false,
  standalone = false,
  status,
  settings,
  discoveredPeers,
  connectedPeer,
  connectingPeerId,
  elapsedSeconds,
  captureStream,
  captureError,
  isCapturingScreen,
  isAudioLive,
  audioBars,
  peerDisplayName,
  onStartScan,
  onStopScan,
  onSelectPeer,
  onTestPair,
  onDisconnect,
  onStartScreenShare,
  onStopScreenShare,
  onToggleAudioOutput,
  onToggleVisibleOffline,
}: PartBPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = captureStream;
    }
  }, [captureStream]);

  const isReceiving = role === 'receiving';
  const isConnected = status === 'connected';
  const isScanning = !isReceiving && status === 'scanning';
  const isConnecting = status === 'connecting';

  const statusText = isConnected
    ? isReceiving
      ? 'Connected'
      : 'Sending'
    : isConnecting
      ? 'Pairing...'
      : isScanning
        ? 'Scanning...'
        : isReceiving
          ? settings.visibleOffline
            ? 'Ready to scan'
            : 'Hidden'
          : 'Ready to send';

  return (
    <div
      className={`flex flex-col bg-[#0B0E0C] text-[#F4F7F5] ${
        compact
          ? 'h-full overflow-hidden rounded-3xl border border-[#223027] shadow-[0_20px_50px_rgba(0,0,0,0.45)]'
          : standalone
            ? 'min-h-screen'
            : 'min-h-[calc(100vh-3rem)]'
      }`}
    >
      {/* Top App Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#1E2A23] bg-[#0B0E0C]/95 px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="truncate font-display text-sm font-semibold tracking-tight text-[#00E676] sm:text-base">
            {isReceiving ? 'Free Mirroring Receiver' : 'Free Mirroring Sender'}
          </h2>
          <div className="hidden items-center gap-1.5 sm:flex">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#2A3B31] bg-[#141A16] px-2 py-0.5 text-[10px] font-semibold text-[#F4F7F5] whitespace-nowrap">
              <Monitor className="h-2.5 w-2.5 text-[#69F0AE]" aria-hidden="true" />
              HD 1080p
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#00E676]/35 bg-[#00E676]/12 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#69F0AE] whitespace-nowrap">
              <WifiOff className="h-2.5 w-2.5" aria-hidden="true" />
              OFFLINE LINK
            </span>
          </div>
        </div>

        {/* Quick Audio ON/OFF Switch */}
        <div className="flex shrink-0 items-center gap-2">
          <label
            htmlFor={`part-b-audio-${compact ? 'c' : 'f'}`}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#C5D3CA]"
          >
            {settings.audioOutput ? (
              <Volume2 className="h-4 w-4 text-[#00E676]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#8FA397]" aria-hidden="true" />
            )}
            <span className="hidden xl:inline">
              {settings.audioOutput ? 'Audio On' : 'Muted'}
            </span>
          </label>
          <button
            id={`part-b-audio-${compact ? 'c' : 'f'}`}
            type="button"
            role="switch"
            aria-checked={settings.audioOutput}
            aria-label="Toggle PC audio"
            onClick={() => onToggleAudioOutput(!settings.audioOutput)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              settings.audioOutput
                ? 'border-[#00E676] bg-[#00E676]/22'
                : 'border-[#2D3B32] bg-[#141A16]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full transition-transform ${
                settings.audioOutput
                  ? 'translate-x-5.5 bg-[#00E676]'
                  : 'translate-x-1 bg-[#7F9487]'
              }`}
            />
          </button>
        </div>
      </header>

      {/* Landscape Body: 16:9 Stage + Control Panel */}
      <div className={`flex flex-1 flex-col ${compact ? 'overflow-y-auto' : 'lg:flex-row lg:overflow-hidden'}`}>
        {/* Main 16:9 Display Stage */}
        <main className={`flex flex-1 flex-col items-center justify-center ${compact ? 'p-4' : 'p-5 sm:p-8 lg:p-10'}`}>
          <div
            className={`relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-3xl border text-center transition-all duration-300 ${
              compact ? '' : 'max-w-[1000px]'
            } ${
              isConnected
                ? 'border-[#00E676]/75 bg-[#101813] shadow-[0_0_56px_rgba(0,230,118,0.2)]'
                : 'border-[#223027] bg-[#141A16]'
            }`}
          >
            {/* Show live video stream inside the 16:9 stage when screen share is active! */}
            {captureStream && isConnected ? (
              <div className="relative h-full w-full bg-[#0B0E0C]">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-contain"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#0B0E0C]/90 via-[#0B0E0C]/40 to-transparent px-5 py-3 text-xs">
                  <span className="font-semibold text-[#F4F7F5]">
                    {isReceiving
                      ? `Receiving from ${peerDisplayName}`
                      : `Sending PC Screen → ${peerDisplayName}`}
                  </span>
                  <span className="font-mono tabular-nums text-[#69F0AE]">
                    HD 1080p · {formatDuration(elapsedSeconds)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center px-6 py-8">
                {/* Glow */}
                <div
                  aria-hidden="true"
                  className={`relative flex items-center justify-center ${
                    compact ? 'h-24 w-24' : 'h-32 w-32 sm:h-40 sm:w-40'
                  }`}
                >
                  {(isConnected || isScanning || (isReceiving && settings.visibleOffline)) && (
                    <>
                      <div className="animate-radar-pulse absolute inset-1 rounded-full border border-[#00E676]/40" />
                      <div className="animate-radar-pulse-delayed absolute inset-1 rounded-full border border-[#69F0AE]/25" />
                    </>
                  )}
                  <div
                    className={`relative flex items-center justify-center rounded-full border transition-all ${
                      compact ? 'h-16 w-16' : 'h-22 w-22 sm:h-26 sm:w-26'
                    } ${
                      isConnected
                        ? 'border-[#69F0AE]/85 bg-[#00E676]/20 shadow-[0_0_40px_rgba(0,230,118,0.34)]'
                        : 'border-[#00E676]/45 bg-[#141A16]'
                    }`}
                  >
                    {isConnected ? (
                      <Cast className={`${compact ? 'h-7 w-7' : 'h-10 w-10'} text-[#00E676]`} strokeWidth={1.9} />
                    ) : (
                      <Radar className={`${compact ? 'h-7 w-7' : 'h-10 w-10'} ${isReceiving && !settings.visibleOffline ? 'text-[#5E7065]' : 'text-[#00E676]'}`} strokeWidth={1.75} />
                    )}
                  </div>
                </div>

                <h3 className={`mt-4 font-display font-semibold tracking-tight text-[#F4F7F5] text-balance ${compact ? 'text-lg' : 'text-2xl sm:text-[28px]'}`}>
                  {isConnected
                    ? isReceiving
                      ? `Receiving from ${peerDisplayName}`
                      : `Sending to ${peerDisplayName}`
                    : isConnecting
                      ? `Pairing with ${peerDisplayName}...`
                      : isReceiving
                        ? settings.visibleOffline
                          ? 'Waiting for Android Device...'
                          : 'PC Hidden from Local Scan'
                        : isScanning
                          ? 'Scanning Android Receivers...'
                          : 'Ready to Send PC Screen'}
                </h3>

                <p className="mt-1.5 text-xs text-[#8FA397] sm:text-sm">
                  {isConnected
                    ? `HD 1080p locked · ${isAudioLive ? 'Audio active' : 'Audio muted'} · ${formatDuration(elapsedSeconds)}`
                    : `${settings.pcName} · ${settings.hostLabel} · ${settings.localIp}`}
                </p>

                {isConnected && (
                  <div className="mt-5 flex h-8 items-end justify-center gap-1" aria-hidden="true">
                    {audioBars.map((bar, idx) => (
                      <span
                        key={idx}
                        className={`h-8 w-1.5 origin-bottom rounded-full transition-transform duration-150 ${
                          isAudioLive ? 'bg-[#00E676]' : 'bg-[#2B3A31]'
                        }`}
                        style={{ transform: `scaleY(${Math.max(0.14, bar / 100)})` }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Capture action bar below 16:9 stage when PC is Sending */}
          {!isReceiving && isConnected && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              {isCapturingScreen ? (
                <button
                  type="button"
                  onClick={onStopScreenShare}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#2B3B31] bg-[#141A16] px-4 text-xs font-semibold text-[#F4F7F5] hover:border-[#00E676]/50"
                >
                  <ScreenShareOff className="h-4 w-4 text-[#69F0AE]" aria-hidden="true" />
                  Stop PC Screen Share
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStartScreenShare}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#00E676]/45 bg-[#00E676]/12 px-4 text-xs font-semibold text-[#69F0AE] hover:bg-[#00E676]/22"
                >
                  <ScreenShare className="h-4 w-4" aria-hidden="true" />
                  Share PC Screen Live
                </button>
              )}

              {captureError && (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#C2D1C7]">
                  <AlertCircle className="h-3.5 w-3.5 text-[#69F0AE]" aria-hidden="true" />
                  {captureError}
                </span>
              )}
            </div>
          )}
        </main>

        {/* Right Control Panel — fixed 300px in full Part B landscape layout */}
        <aside
          className={`flex shrink-0 flex-col justify-between border-t border-[#1E2A23] bg-[#141A16] ${
            compact ? 'p-4' : 'w-full p-6 lg:w-[300px] lg:border-t-0 lg:border-l'
          }`}
        >
          <div className="flex flex-col gap-5">
            {/* PC Name & Status */}
            <div className="flex items-start gap-3 pb-4 border-b border-[#202C25]">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isConnected ? 'bg-[#00E676] text-[#0B0E0C]' : 'bg-[#1D2821] text-[#00E676]'}`}>
                <Monitor className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-[15px] font-semibold text-[#F4F7F5]">
                  {settings.pcName}
                </p>
                <p className={`mt-0.5 text-xs font-medium ${isConnected ? 'text-[#00E676]' : settings.visibleOffline ? 'text-[#69F0AE]' : 'text-[#8FA397]'}`}>
                  {statusText}
                </p>
              </div>
            </div>

            {isReceiving ? (
              <>
                {/* Visible Offline Toggle */}
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <label htmlFor={`part-b-visible-${compact ? 'c' : 'f'}`} className="flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#F4F7F5]">
                      {settings.visibleOffline ? (
                        <Wifi className="h-4 w-4 text-[#00E676]" aria-hidden="true" />
                      ) : (
                        <WifiOff className="h-4 w-4 text-[#8FA397]" aria-hidden="true" />
                      )}
                      Visible Offline
                    </label>
                    <p className="mt-0.5 text-xs text-[#8FA397]">
                      Allow local discovery without internet
                    </p>
                  </div>
                  <button
                    id={`part-b-visible-${compact ? 'c' : 'f'}`}
                    type="button"
                    role="switch"
                    aria-checked={settings.visibleOffline}
                    onClick={() => onToggleVisibleOffline(!settings.visibleOffline)}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                      settings.visibleOffline
                        ? 'border-[#00E676] bg-[#00E676]/22'
                        : 'border-[#2D3B32] bg-[#0B0E0C]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full transition-transform ${
                        settings.visibleOffline ? 'translate-x-6 bg-[#00E676]' : 'translate-x-1 bg-[#7F9487]'
                      }`}
                    />
                  </button>
                </div>

                <div className="h-px bg-[#202C25]" />

                <div className="flex flex-col gap-3.5 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#F4F7F5]">Output Quality</p>
                      <p className="text-xs text-[#8FA397]">Locked to HD 1080p</p>
                    </div>
                    <Lock className="mt-0.5 h-4 w-4 text-[#00E676]" aria-hidden="true" />
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#F4F7F5]">Audio Output</p>
                      <p className="text-xs text-[#8FA397]">
                        {settings.audioOutput ? 'Included by default' : 'Muted'}
                      </p>
                    </div>
                    {settings.audioOutput ? (
                      <Volume2 className="mt-0.5 h-4 w-4 text-[#00E676]" aria-hidden="true" />
                    ) : (
                      <VolumeX className="mt-0.5 h-4 w-4 text-[#8FA397]" aria-hidden="true" />
                    )}
                  </div>
                </div>
              </>
            ) : (
              /* Discovered Android Receivers list when Part B is Sending */
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#F4F7F5]">Android Receivers</p>
                  {discoveredPeers.length > 0 && !isConnected && (
                    <button
                      type="button"
                      onClick={isScanning ? onStopScan : onStartScan}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#69F0AE]"
                    >
                      <RefreshCw className={`h-3 w-3 ${isScanning ? 'animate-spin' : ''}`} aria-hidden="true" />
                      Rescan
                    </button>
                  )}
                </div>

                {discoveredPeers.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#24322A] bg-[#0F1411] p-3.5 text-center text-xs text-[#8FA397]">
                    {isScanning ? 'Searching Android devices...' : 'Scan to discover Android receivers.'}
                  </p>
                ) : (
                  discoveredPeers.map((peer) => {
                    const peerConnected = isConnected && connectedPeer?.id === peer.id;
                    const peerConnecting = isConnecting && connectingPeerId === peer.id;
                    return (
                      <button
                        key={peer.id}
                        type="button"
                        onClick={() => onSelectPeer(peer)}
                        disabled={isConnecting || (isConnected && !peerConnected)}
                        className={`flex min-h-[54px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                          peerConnected
                            ? 'border-[#00E676]/60 bg-[#16211A]'
                            : 'border-[#212D26] bg-[#0F1411] hover:border-[#00E676]/45'
                        }`}
                      >
                        <Smartphone className="h-4 w-4 shrink-0 text-[#00E676]" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#F4F7F5]">
                            {peer.name}
                          </p>
                          <p className="truncate text-[10px] font-mono text-[#8FA397]">
                            {getTransportLabel(peer.transport)}
                            {peer.isLiveLocal && !standalone ? ' · Part A' : ''}
                          </p>
                        </div>
                        {peerConnected ? (
                          <Check className="h-3.5 w-3.5 text-[#00E676]" aria-hidden="true" />
                        ) : peerConnecting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#69F0AE]" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-[#8FA397]" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Primary Action Button */}
          <div className="mt-6">
            {isConnected ? (
              <button
                type="button"
                onClick={onDisconnect}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#FF5252] px-5 text-sm font-bold text-[#0B0E0C] transition-all hover:bg-[#FF6E6E] whitespace-nowrap"
              >
                {isReceiving ? (
                  <Unplug className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                )}
                {isReceiving ? 'Disconnect' : 'Stop Sending'}
              </button>
            ) : isReceiving ? (
              <button
                type="button"
                onClick={onTestPair}
                disabled={isConnecting}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#00E676] px-5 text-sm font-bold text-[#0B0E0C] transition-all hover:bg-[#69F0AE] disabled:opacity-60 whitespace-nowrap"
              >
                <PlugZap className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
                {isConnecting ? 'Pairing...' : 'Test Local Pair'}
              </button>
            ) : isScanning ? (
              <button
                type="button"
                onClick={onStopScan}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#00E676]/55 bg-[#141A16] px-5 text-sm font-bold text-[#69F0AE] hover:bg-[#1B251F] whitespace-nowrap"
              >
                <Radar className="h-4 w-4" aria-hidden="true" />
                Stop Scanning
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartScan}
                disabled={isConnecting}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#00E676] px-5 text-sm font-bold text-[#0B0E0C] transition-all hover:bg-[#69F0AE] disabled:opacity-60 whitespace-nowrap"
              >
                <Radar className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
                Scan Android Device
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
