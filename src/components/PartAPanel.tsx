import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Cast,
  Check,
  ChevronRight,
  Laptop,
  Loader2,
  Lock,
  Monitor,
  PlugZap,
  Radar,
  Radio,
  RefreshCw,
  ScreenShare,
  ScreenShareOff,
  Settings,
  Smartphone,
  Square,
  Unplug,
  Usb,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  AppTab,
  DiscoveredPeer,
  LinkStatus,
  PartASettings,
  TransportFilter,
} from '../types/mirror';
import { getTransportLabel } from '../hooks/useMirrorLink';
import { StatusOrb } from './StatusOrb';

interface PartAPanelProps {
  role: 'sending' | 'receiving';
  compact?: boolean;
  standalone?: boolean;
  status: LinkStatus;
  settings: PartASettings;
  discoveredPeers: DiscoveredPeer[];
  connectedPeer: DiscoveredPeer | null;
  connectingPeerId: string | null;
  hasScanned: boolean;
  elapsedSeconds: number;
  captureStream: MediaStream | null;
  captureError: string | null;
  isCapturingScreen: boolean;
  isAudioLive: boolean;
  audioLevel: number;
  audioBars: number[];
  peerDisplayName: string;
  onStartScan: () => void;
  onStopScan: () => void;
  onSelectPeer: (peer: DiscoveredPeer) => void;
  onTestPair: () => void;
  onStopMirroring: () => void;
  onStartScreenShare: () => void;
  onStopScreenShare: () => void;
  onToggleAudio: (next: boolean) => void;
  onDeviceNameChange: (name: string) => void;
  onTransportChange: (filter: TransportFilter) => void;
  onVisibleOfflineChange: (next: boolean) => void;
}

const TRANSPORT_OPTIONS: Array<{
  id: TransportFilter;
  label: string;
  description: string;
  icon: typeof Wifi;
}> = [
  { id: 'auto', label: 'All Local Links', description: 'Hotspot, Wi-Fi, and USB', icon: Radio },
  { id: 'hotspot', label: 'Mobile Hotspot', description: 'Data turned off', icon: Radio },
  { id: 'wifi', label: 'Local Wi-Fi', description: 'No internet required', icon: Wifi },
  { id: 'usb', label: 'USB Tethering', description: 'Direct cable link', icon: Usb },
];

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PartAPanel({
  role,
  compact = false,
  standalone = false,
  status,
  settings,
  discoveredPeers,
  connectedPeer,
  connectingPeerId,
  hasScanned,
  elapsedSeconds,
  captureStream,
  captureError,
  isCapturingScreen,
  isAudioLive,
  audioLevel,
  audioBars,
  peerDisplayName,
  onStartScan,
  onStopScan,
  onSelectPeer,
  onTestPair,
  onStopMirroring,
  onStartScreenShare,
  onStopScreenShare,
  onToggleAudio,
  onDeviceNameChange,
  onTransportChange,
  onVisibleOfflineChange,
}: PartAPanelProps) {
  const [activeTab, setActiveTab] = useState<AppTab>('scan');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = captureStream;
    }
  }, [captureStream, activeTab]);

  const isSending = role === 'sending';
  const isConnected = status === 'connected';
  const isScanning = isSending && status === 'scanning';
  const isConnecting = status === 'connecting';

  const orbStatus = isConnected
    ? 'mirroring'
    : isConnecting
      ? 'connecting'
      : isScanning
        ? 'scanning'
        : 'idle';

  const headline = isSending
    ? isConnected
      ? `Sending to ${connectedPeer?.name ?? peerDisplayName}`
      : isConnecting
        ? 'Pairing PC Receiver'
        : isScanning
          ? 'Scanning Local Network'
          : hasScanned && discoveredPeers.length > 0
            ? 'PC Receivers Ready'
            : 'Ready to Send'
    : isConnected
      ? `Receiving from ${peerDisplayName}`
      : isConnecting
        ? `Pairing with ${peerDisplayName}`
        : settings.visibleOffline
          ? 'Waiting for Windows PC...'
          : 'Hidden from Local Scan';

  const subtitle = isSending
    ? isConnected
      ? `HD 1080p locked · ${settings.includeAudio ? 'Live audio ON' : 'Audio muted'} · ${formatDuration(elapsedSeconds)}`
      : isScanning
        ? 'Searching Windows PC receivers · No internet'
        : `HD 1080p locked · ${settings.includeAudio ? 'Live audio ON' : 'Audio muted'}`
    : isConnected
      ? `HD 1080p locked · ${isAudioLive ? 'Audio active' : 'Audio muted'} · ${formatDuration(elapsedSeconds)}`
      : `${settings.deviceName || 'Android Phone'} · HD 1080p locked`;

  const renderPrimaryButton = () => {
    if (isConnected) {
      return (
        <button
          type="button"
          onClick={onStopMirroring}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#FF5252] px-5 text-sm font-bold text-[#0B0E0C] transition-all duration-150 hover:bg-[#FF6E6E] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E6E] whitespace-nowrap"
        >
          {isSending ? (
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : (
            <Unplug className="h-4 w-4" aria-hidden="true" />
          )}
          {isSending ? 'Stop Mirroring' : 'Disconnect'}
        </button>
      );
    }

    if (isSending) {
      if (isScanning) {
        return (
          <button
            type="button"
            onClick={onStopScan}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#00E676]/55 bg-[#141A16] px-5 text-sm font-bold text-[#69F0AE] transition-colors hover:bg-[#1B251F] whitespace-nowrap"
          >
            <Radar className="h-4 w-4" aria-hidden="true" />
            Stop Scanning
          </button>
        );
      }

      return (
        <button
          type="button"
          onClick={onStartScan}
          disabled={isConnecting}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#00E676] px-5 text-sm font-bold text-[#0B0E0C] transition-all duration-150 hover:bg-[#69F0AE] active:scale-[0.985] disabled:opacity-60 whitespace-nowrap"
        >
          <Radar className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
          {isConnecting ? 'Connecting...' : 'Scan PC Receiver'}
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={onTestPair}
        disabled={isConnecting}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#00E676] px-5 text-sm font-bold text-[#0B0E0C] transition-all duration-150 hover:bg-[#69F0AE] active:scale-[0.985] disabled:opacity-60 whitespace-nowrap"
      >
        <PlugZap className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
        {isConnecting ? 'Pairing...' : 'Test Local Pair'}
      </button>
    );
  };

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
      {/* Part A Top Bar */}
      <header
        className={`flex h-14 shrink-0 items-center border-b border-[#1E2822] bg-[#0B0E0C]/95 px-4 ${
          standalone ? 'sticky top-0 z-30 justify-center backdrop-blur-md' : 'justify-between'
        }`}
      >
        {!standalone && (
          <span className="text-[11px] font-semibold text-[#8FA397] whitespace-nowrap">
            Part A · {isSending ? 'Sending' : 'Receiving'}
          </span>
        )}

        <div className="flex items-center gap-2.5">
          <h1 className="font-display text-lg font-semibold tracking-tight text-[#00E676] whitespace-nowrap">
            Free Mirroring
          </h1>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#00E676]/35 bg-[#00E676]/12 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-[#69F0AE] whitespace-nowrap">
            <WifiOff className="h-3 w-3" aria-hidden="true" />
            OFFLINE
          </span>
        </div>

        {!standalone && (
          <span className="w-10 text-right text-[11px] font-mono text-[#69F0AE] whitespace-nowrap">
            1080p
          </span>
        )}
      </header>

      {/* Main Content */}
      <div className={`flex-1 overflow-y-auto ${compact ? 'p-4' : 'mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8'}`}>
        {activeTab === 'scan' ? (
          <div
            className={
              compact
                ? 'flex flex-col gap-4'
                : 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 lg:items-stretch'
            }
          >
            {/* Status Badge Stage */}
            <section
              className={`flex flex-col items-center justify-between rounded-3xl border px-5 py-6 text-center transition-colors ${
                isConnected && !isSending
                  ? 'border-[#00E676]/65 bg-[#101813] shadow-[0_0_40px_rgba(0,230,118,0.16)]'
                  : 'border-[#1E2A23] bg-[#141A16]'
              } ${compact ? '' : 'lg:col-span-5 lg:px-8 lg:py-10'}`}
            >
              <div className="flex w-full flex-col items-center">
                <div className={compact ? 'scale-90' : ''}>
                  <StatusOrb status={orbStatus} />
                </div>

                <h3 className={`mt-4 font-display font-semibold tracking-tight text-[#F4F7F5] text-balance ${compact ? 'text-xl' : 'text-2xl'}`}>
                  {headline}
                </h3>

                <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#8FA397] tabular-nums sm:text-sm">
                  {subtitle}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-t border-[#202C25] pt-3.5 text-xs font-medium text-[#A9B9B0]">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <Lock className="h-3 w-3 text-[#00E676]" aria-hidden="true" />
                    HD 1080p
                  </span>
                  <span aria-hidden="true" className="text-[#3A4C41]">·</span>
                  <button
                    type="button"
                    onClick={() => onToggleAudio(!settings.includeAudio)}
                    className="inline-flex items-center gap-1 whitespace-nowrap hover:text-[#69F0AE]"
                  >
                    {settings.includeAudio ? (
                      <Volume2 className="h-3.5 w-3.5 text-[#00E676]" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 text-[#8FA397]" aria-hidden="true" />
                    )}
                    {settings.includeAudio ? 'Audio ON' : 'Audio OFF'}
                  </button>
                </div>

                {/* Receiving live video or audio bars */}
                {!isSending && isConnected && (
                  <div className="mt-4 w-full">
                    {captureStream ? (
                      <div className="overflow-hidden rounded-2xl border border-[#00E676]/45 bg-[#0B0E0C]">
                        <video
                          ref={videoRef}
                          autoPlay
                          muted
                          playsInline
                          className="aspect-video w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="mt-2 flex h-9 items-end justify-center gap-1" aria-hidden="true">
                        {audioBars.map((bar, idx) => (
                          <span
                            key={idx}
                            className={`h-9 w-1.5 origin-bottom rounded-full transition-transform duration-150 ${
                              isAudioLive ? 'bg-[#00E676]' : 'bg-[#2B3A31]'
                            }`}
                            style={{ transform: `scaleY(${Math.max(0.14, bar / 100)})` }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Sending audio level meter */}
                {isSending && isConnected && (
                  <div className="mt-4 w-full max-w-xs">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-[#8FA397]">
                      <span>{settings.includeAudio ? 'Audio Stream Level' : 'Audio Muted'}</span>
                      <span className="font-mono tabular-nums text-[#69F0AE]">
                        {settings.includeAudio ? `${audioLevel}%` : '0%'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B0E0C]">
                      <div
                        className={`h-full rounded-full transition-all duration-150 ${
                          settings.includeAudio ? 'bg-[#00E676]' : 'bg-[#35443B]'
                        }`}
                        style={{ width: `${settings.includeAudio ? audioLevel : 0}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-6 w-full">
                {renderPrimaryButton()}
              </div>
            </section>

            {/* Right / Lower Area: Discovered Receivers (when Sending) or Receive Info (when Receiving) */}
            <section className={`flex flex-col gap-4 ${compact ? '' : 'lg:col-span-7'}`}>
              {isSending && isConnected && (
                <div className="rounded-3xl border border-[#00E676]/35 bg-[#141A16] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div>
                      <h4 className="font-display text-sm font-semibold text-[#F4F7F5]">
                        Live Stream to {connectedPeer?.name ?? peerDisplayName}
                      </h4>
                      <p className="mt-0.5 text-xs text-[#8FA397]">
                        Share your screen to stream live HD 1080p video to your paired PC.
                      </p>
                    </div>
                    {isCapturingScreen ? (
                      <button
                        type="button"
                        onClick={onStopScreenShare}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2B3B31] bg-[#1A241E] px-3 text-xs font-semibold text-[#F4F7F5] hover:border-[#00E676]/45 whitespace-nowrap"
                      >
                        <ScreenShareOff className="h-3.5 w-3.5 text-[#69F0AE]" aria-hidden="true" />
                        Stop Share
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onStartScreenShare}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#00E676]/40 bg-[#00E676]/12 px-3 text-xs font-semibold text-[#69F0AE] hover:bg-[#00E676]/20 whitespace-nowrap"
                      >
                        <ScreenShare className="h-3.5 w-3.5" aria-hidden="true" />
                        Share Screen
                      </button>
                    )}
                  </div>

                  {captureError && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#34443A] bg-[#0F1411] p-2.5 text-xs text-[#C2D1C7]">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#69F0AE]" aria-hidden="true" />
                      <span>{captureError}</span>
                    </div>
                  )}

                  {isCapturingScreen && captureStream && (
                    <div className="mt-3 overflow-hidden rounded-2xl border border-[#233028] bg-[#0B0E0C]">
                      <video
                        ref={videoRef}
                        autoPlay
                        muted
                        playsInline
                        className="aspect-video w-full object-contain"
                      />
                    </div>
                  )}
                </div>
              )}

              {isSending ? (
                <div className="flex flex-1 flex-col rounded-3xl border border-[#1E2A23] bg-[#141A16]/75 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-sm font-semibold text-[#F4F7F5]">
                        Windows PC Receivers
                      </h4>
                      <p className="mt-0.5 text-xs text-[#8FA397]">
                        No QR codes · Local offline discovery
                      </p>
                    </div>
                    {discoveredPeers.length > 0 && !isConnected && (
                      <button
                        type="button"
                        onClick={isScanning ? onStopScan : onStartScan}
                        className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#69F0AE] hover:bg-[#1E2922] whitespace-nowrap"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${isScanning ? 'animate-spin' : ''}`} aria-hidden="true" />
                        {isScanning ? 'Scanning' : 'Rescan'}
                      </button>
                    )}
                  </div>

                  <div className="mt-3.5 flex flex-1 flex-col gap-2.5">
                    {discoveredPeers.length === 0 ? (
                      <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#24322A] bg-[#0F1411] px-4 py-8 text-center">
                        <Radar className={`h-5 w-5 text-[#00E676] ${isScanning ? 'animate-pulse' : ''}`} aria-hidden="true" />
                        <p className="mt-3 text-xs font-medium text-[#E5ECE7]">
                          {isScanning ? 'Listening on local subnet...' : 'No PC receivers discovered yet'}
                        </p>
                        <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-[#8FA397]">
                          Tap Scan PC Receiver to find nearby Windows receivers over hotspot, Wi-Fi, or USB.
                        </p>
                      </div>
                    ) : (
                      discoveredPeers.map((peer) => {
                        const peerConnected = isConnected && connectedPeer?.id === peer.id;
                        const peerConnecting = isConnecting && connectingPeerId === peer.id;
                        const Icon = peer.transport === 'wifi' ? Monitor : Laptop;
                        return (
                          <button
                            key={peer.id}
                            type="button"
                            onClick={() => onSelectPeer(peer)}
                            disabled={isConnecting || (isConnected && !peerConnected)}
                            className={`group flex min-h-[64px] w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all ${
                              peerConnected
                                ? 'border-[#00E676]/60 bg-[#16211A]'
                                : 'border-[#212D26] bg-[#0F1411] hover:border-[#00E676]/45 hover:bg-[#17201B]'
                            }`}
                          >
                            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${peerConnected ? 'bg-[#00E676] text-[#0B0E0C]' : 'bg-[#1B251F] text-[#00E676]'}`}>
                              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-[#F4F7F5]">
                                  {peer.name}
                                </span>
                                {peer.isLiveLocal && !standalone && (
                                  <span className="text-[10px] font-semibold text-[#69F0AE] whitespace-nowrap">
                                    · Part B
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-[#8FA397] font-mono tabular-nums">
                                {getTransportLabel(peer.transport)} · {peer.ipAddress}
                              </p>
                            </div>
                            <div className="shrink-0">
                              {peerConnected ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00E676]">
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  Paired
                                </span>
                              ) : peerConnecting ? (
                                <Loader2 className="h-4 w-4 animate-spin text-[#69F0AE]" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-[#8FA397] group-hover:text-[#69F0AE]" aria-hidden="true" />
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 flex-col justify-center rounded-3xl border border-[#1E2A23] bg-[#141A16]/75 p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B251F] text-[#00E676]">
                      <Smartphone className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-semibold text-[#F4F7F5]">
                        Android Receiver Mode
                      </h4>
                      <p className="text-xs text-[#8FA397]">
                        {settings.visibleOffline ? 'Ready for Windows PC (Part B) to connect' : 'Hidden from local discovery'}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[#8FA397]">
                    Roles are swapped so Part A receives HD 1080p video and audio from Part B. You can swap back anytime using the top bar button.
                  </p>
                </div>
              )}
            </section>
          </div>
        ) : (
          /* Settings Tab */
          <div className={compact ? 'flex flex-col gap-4' : 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8'}>
            <section className={`overflow-hidden rounded-3xl border border-[#1E2A23] bg-[#141A16] ${compact ? '' : 'lg:col-span-7'}`}>
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-[#F4F7F5]">
                    {isSending ? 'Include Audio' : 'Audio Output'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#8FA397]">
                    {isSending ? 'Stream device audio with video' : 'Play incoming stream audio'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.includeAudio}
                  onClick={() => onToggleAudio(!settings.includeAudio)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                    settings.includeAudio ? 'border-[#00E676] bg-[#00E676]/22' : 'border-[#2D3B32] bg-[#0B0E0C]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full transition-transform ${
                      settings.includeAudio ? 'translate-x-6 bg-[#00E676]' : 'translate-x-1 bg-[#7F9487]'
                    }`}
                  />
                </button>
              </div>

              {!isSending && (
                <>
                  <div className="mx-5 h-px bg-[#1F2B24]" />
                  <div className="flex items-center justify-between gap-4 px-5 py-4">
                    <div>
                      <p className="text-sm font-semibold text-[#F4F7F5]">Visible Offline</p>
                      <p className="mt-0.5 text-xs text-[#8FA397]">
                        Allow Windows PC to discover this phone
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.visibleOffline}
                      onClick={() => onVisibleOfflineChange(!settings.visibleOffline)}
                      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                        settings.visibleOffline ? 'border-[#00E676] bg-[#00E676]/22' : 'border-[#2D3B32] bg-[#0B0E0C]'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 rounded-full transition-transform ${
                          settings.visibleOffline ? 'translate-x-6 bg-[#00E676]' : 'translate-x-1 bg-[#7F9487]'
                        }`}
                      />
                    </button>
                  </div>
                </>
              )}

              <div className="mx-5 h-px bg-[#1F2B24]" />
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-[#F4F7F5]">Stream Quality</p>
                  <p className="mt-0.5 text-xs text-[#8FA397]">Locked for consistent clarity</p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#69F0AE]">HD (1080p)</span>
              </div>

              <div className="mx-5 h-px bg-[#1F2B24]" />
              <div className="px-5 py-4">
                <p className="text-sm font-semibold text-[#F4F7F5]">Connection Mode</p>
                <p className="mt-0.5 text-xs text-[#69F0AE]">
                  Local Offline Link (No Internet Required)
                </p>
              </div>
            </section>

            <section className={`flex flex-col gap-4 ${compact ? '' : 'lg:col-span-5'}`}>
              <div className="rounded-3xl border border-[#1E2A23] bg-[#141A16] p-5">
                <label htmlFor="part-a-device-name" className="block text-sm font-semibold text-[#F4F7F5]">
                  Android Device Name
                </label>
                <input
                  id="part-a-device-name"
                  type="text"
                  value={settings.deviceName}
                  onChange={(e) => onDeviceNameChange(e.target.value)}
                  maxLength={32}
                  className="mt-3 h-10 w-full rounded-xl border border-[#243229] bg-[#0B0E0C] px-3 text-sm text-[#F4F7F5] focus:border-[#00E676] focus:outline-none"
                />
              </div>

              {isSending && (
                <div className="rounded-3xl border border-[#1E2A23] bg-[#141A16] p-4">
                  <p className="px-1 text-xs font-semibold text-[#F4F7F5]">Offline Link Filter</p>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {TRANSPORT_OPTIONS.map((opt) => {
                      const active = settings.preferredTransport === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onTransportChange(opt.id)}
                          className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                            active
                              ? 'border-[#00E676]/55 bg-[#00E676]/12 text-[#F4F7F5]'
                              : 'border-[#212D26] bg-[#0F1411] text-[#8FA397] hover:text-[#D5E1D9]'
                          }`}
                        >
                          <p className="font-semibold truncate">{opt.label}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Part A Bottom Two-Tab Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className={`grid h-16 shrink-0 grid-cols-2 border-t border-[#1E2822] bg-[#0B0E0C]/95 backdrop-blur-md pb-safe ${
          standalone ? 'sticky bottom-0 z-30' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveTab('scan')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
            activeTab === 'scan' ? 'text-[#00E676]' : 'text-[#8FA397] hover:text-[#D5E1D9]'
          }`}
        >
          {isSending ? (
            <Radar className="h-5 w-5" strokeWidth={activeTab === 'scan' ? 2.3 : 1.9} aria-hidden="true" />
          ) : (
            <Cast className="h-5 w-5" strokeWidth={activeTab === 'scan' ? 2.3 : 1.9} aria-hidden="true" />
          )}
          <span>{isSending ? 'Scan' : 'Receive'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
            activeTab === 'settings' ? 'text-[#00E676]' : 'text-[#8FA397] hover:text-[#D5E1D9]'
          }`}
        >
          <Settings className="h-5 w-5" strokeWidth={activeTab === 'settings' ? 2.3 : 1.9} aria-hidden="true" />
          <span>Settings</span>
        </button>
      </nav>
    </div>
  );
}
