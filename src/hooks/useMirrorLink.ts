import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  DiscoveredPeer,
  LinkBroadcastMessage,
  LinkStatus,
  LocalTransport,
  MirrorDirection,
  PartASettings,
  PartBSettings,
  TransportFilter,
  ViewMode,
} from '../types/mirror';

const PART_A_KEY = 'free_mirroring_settings_v1';
const PART_B_KEY = 'free_mirroring_receiver_settings_v1';
const LINK_PREFS_KEY = 'free_mirroring_link_prefs_v1';
const BROADCAST_CHANNEL_NAME = 'free-mirroring-offline-link';

const DEFAULT_PART_A: PartASettings = {
  includeAudio: true,
  deviceName: 'Android Phone',
  preferredTransport: 'auto',
  visibleOffline: true,
};

const DEFAULT_PART_B: PartBSettings = {
  pcName: 'Windows PC Receiver',
  hostLabel: 'STUDIO-WIN11',
  localIp: '192.168.43.128',
  visibleOffline: true,
  audioOutput: true,
};

const EXTRA_WINDOWS_PEERS: DiscoveredPeer[] = [
  {
    id: 'win-office-02',
    name: 'Workstation Receiver',
    hostLabel: 'DESK-OFFICE-PC',
    ipAddress: '192.168.1.42',
    port: 8765,
    transport: 'wifi',
    role: 'windows',
    resolution: '1080p',
    supportsAudio: true,
  },
  {
    id: 'win-usb-03',
    name: 'USB Tether Receiver',
    hostLabel: 'DEV-RIG-WIN10',
    ipAddress: '192.168.42.90',
    port: 8765,
    transport: 'usb',
    role: 'windows',
    resolution: '1080p',
    supportsAudio: true,
  },
];

const EXTRA_ANDROID_PEERS: DiscoveredPeer[] = [
  {
    id: 'and-tablet-02',
    name: 'Galaxy Tab S9',
    hostLabel: 'TAB-S9-LOCAL',
    ipAddress: '192.168.1.88',
    port: 8765,
    transport: 'wifi',
    role: 'android',
    resolution: '1080p',
    supportsAudio: true,
  },
  {
    id: 'and-usb-03',
    name: 'Pixel USB Link',
    hostLabel: 'PIXEL-USB',
    ipAddress: '192.168.42.19',
    port: 8765,
    transport: 'usb',
    role: 'android',
    resolution: '1080p',
    supportsAudio: true,
  },
];

function loadPartASettings(): PartASettings {
  try {
    const raw = window.localStorage.getItem(PART_A_KEY);
    if (!raw) return DEFAULT_PART_A;
    const parsed = JSON.parse(raw) as Partial<PartASettings>;
    return {
      includeAudio:
        typeof parsed.includeAudio === 'boolean' ? parsed.includeAudio : true,
      deviceName:
        typeof parsed.deviceName === 'string' && parsed.deviceName.trim()
          ? parsed.deviceName.trim().slice(0, 32)
          : DEFAULT_PART_A.deviceName,
      preferredTransport:
        parsed.preferredTransport === 'hotspot' ||
        parsed.preferredTransport === 'wifi' ||
        parsed.preferredTransport === 'usb'
          ? parsed.preferredTransport
          : 'auto',
      visibleOffline:
        typeof parsed.visibleOffline === 'boolean' ? parsed.visibleOffline : true,
    };
  } catch {
    return DEFAULT_PART_A;
  }
}

function loadPartBSettings(): PartBSettings {
  try {
    const raw = window.localStorage.getItem(PART_B_KEY);
    if (!raw) return DEFAULT_PART_B;
    const parsed = JSON.parse(raw) as Partial<PartBSettings>;
    return {
      pcName:
        typeof parsed.pcName === 'string' && parsed.pcName.trim()
          ? parsed.pcName.trim().slice(0, 36)
          : DEFAULT_PART_B.pcName,
      hostLabel:
        typeof parsed.hostLabel === 'string' && parsed.hostLabel.trim()
          ? parsed.hostLabel.trim().slice(0, 24)
          : DEFAULT_PART_B.hostLabel,
      localIp:
        typeof parsed.localIp === 'string' && parsed.localIp.trim()
          ? parsed.localIp.trim()
          : DEFAULT_PART_B.localIp,
      visibleOffline:
        typeof parsed.visibleOffline === 'boolean' ? parsed.visibleOffline : true,
      audioOutput:
        typeof parsed.audioOutput === 'boolean' ? parsed.audioOutput : true,
    };
  } catch {
    return DEFAULT_PART_B;
  }
}

function loadInitialViewMode(): ViewMode {
  if (typeof window === 'undefined') return 'split';
  const param = new URLSearchParams(window.location.search).get('mode');
  if (param === 'sender' || param === 'partA') return 'partA';
  if (param === 'receiver' || param === 'partB') return 'partB';
  if (param === 'split') return 'split';
  return 'split';
}

function loadInitialDirection(): MirrorDirection {
  try {
    const raw = window.localStorage.getItem(LINK_PREFS_KEY);
    if (!raw) return 'A_to_B';
    const parsed = JSON.parse(raw) as { direction?: string };
    return parsed.direction === 'B_to_A' ? 'B_to_A' : 'A_to_B';
  } catch {
    return 'A_to_B';
  }
}

export function getTransportLabel(transport: LocalTransport): string {
  switch (transport) {
    case 'hotspot':
      return 'Mobile Hotspot';
    case 'wifi':
      return 'Local Wi-Fi';
    case 'usb':
      return 'USB Tethering';
  }
}

export function useMirrorLink(fixedRole?: 'sender' | 'receiver') {
  const [viewMode, setViewModeState] = useState<ViewMode>(loadInitialViewMode);
  const [direction, setDirectionState] = useState<MirrorDirection>(() =>
    fixedRole ? 'A_to_B' : loadInitialDirection()
  );
  const [partA, setPartA] = useState<PartASettings>(loadPartASettings);
  const [partB, setPartB] = useState<PartBSettings>(loadPartBSettings);

  const [status, setStatus] = useState<LinkStatus>('idle');
  const [hasScanned, setHasScanned] = useState(false);
  const [discoveredPeers, setDiscoveredPeers] = useState<DiscoveredPeer[]>([]);
  const [connectedPeer, setConnectedPeer] = useState<DiscoveredPeer | null>(null);
  const [connectingPeerId, setConnectingPeerId] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [captureStream, setCaptureStream] = useState<MediaStream | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [isCapturingScreen, setIsCapturingScreen] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [audioBars, setAudioBars] = useState<number[]>(() =>
    Array.from({ length: 16 }, () => 10)
  );

  const tabIdRef = useRef<string>(`tab-${Math.random().toString(36).slice(2, 9)}`);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const scanTimersRef = useRef<number[]>([]);
  const connectTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioFrameRef = useRef<number | null>(null);

  const clearScanTimers = useCallback(() => {
    scanTimersRef.current.forEach((id) => window.clearTimeout(id));
    scanTimersRef.current = [];
  }, []);

  const stopAudioMeter = useCallback(() => {
    if (audioFrameRef.current !== null) {
      window.cancelAnimationFrame(audioFrameRef.current);
      audioFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopScreenCapture = useCallback(() => {
    stopAudioMeter();
    setCaptureStream((prev) => {
      if (prev) {
        prev.getTracks().forEach((track) => track.stop());
      }
      return null;
    });
    setIsCapturingScreen(false);
  }, [stopAudioMeter]);

  // Persist settings
  useEffect(() => {
    try {
      window.localStorage.setItem(PART_A_KEY, JSON.stringify(partA));
    } catch {
      // Ignore storage error
    }
  }, [partA]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PART_B_KEY, JSON.stringify(partB));
    } catch {
      // Ignore storage error
    }
  }, [partB]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LINK_PREFS_KEY, JSON.stringify({ direction }));
    } catch {
      // Ignore storage error
    }
  }, [direction]);

  // Keep URL query param synced with current view mode
  const setViewMode = useCallback((next: ViewMode) => {
    setViewModeState(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', next);
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  // Derive active roles (locked to A_to_B when fixedRole is specified)
  const effectiveDirection: MirrorDirection = fixedRole ? 'A_to_B' : direction;
  const isPartASending = effectiveDirection === 'A_to_B';
  const isPartBSending = effectiveDirection === 'B_to_A';
  const senderAudioOn = isPartASending ? partA.includeAudio : partB.audioOutput;
  const receiverAudioOn = isPartASending ? partB.audioOutput : partA.includeAudio;
  const isAudioLive = status === 'connected' && senderAudioOn && receiverAudioOn;
  const isReceiverVisible = isPartASending ? partB.visibleOffline : partA.visibleOffline;

  // Dynamic self-representation of the opposite side for live pairing
  const liveTargetPeer = useMemo<DiscoveredPeer>(() => {
    if (isPartASending) {
      return {
        id: 'live-part-b',
        name: partB.pcName,
        hostLabel: partB.hostLabel,
        ipAddress: partB.localIp,
        port: 8765,
        transport: 'hotspot',
        role: 'windows',
        isLiveLocal: true,
        resolution: '1080p',
        supportsAudio: true,
      };
    }
    return {
      id: 'live-part-a',
      name: partA.deviceName || 'Android Phone',
      hostLabel: 'ANDROID-SENDER',
      ipAddress: '192.168.43.101',
      port: 8765,
      transport: partA.preferredTransport === 'auto' ? 'hotspot' : partA.preferredTransport,
      role: 'android',
      isLiveLocal: true,
      resolution: '1080p',
      supportsAudio: true,
    };
  }, [
    isPartASending,
    partA.deviceName,
    partA.preferredTransport,
    partB.hostLabel,
    partB.localIp,
    partB.pcName,
  ]);

  // Cross-tab BroadcastChannel sync
  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channelRef.current = channel;

    channel.onmessage = (event: MessageEvent<LinkBroadcastMessage>) => {
      const msg = event.data;
      if (!msg || msg.tabId === tabIdRef.current) return;

      if (msg.type === 'DIRECTION_CHANGED' && msg.direction) {
        clearScanTimers();
        stopScreenCapture();
        setDirectionState(msg.direction);
        setStatus('idle');
        setHasScanned(false);
        setDiscoveredPeers([]);
        setConnectedPeer(null);
        setConnectingPeerId(null);
        setCaptureError(null);
      }

      if (msg.type === 'AUDIO_STATE_CHANGED') {
        if (typeof msg.senderAudio === 'boolean') {
          if (direction === 'A_to_B') {
            setPartA((prev) => ({ ...prev, includeAudio: msg.senderAudio! }));
          } else {
            setPartB((prev) => ({ ...prev, audioOutput: msg.senderAudio! }));
          }
        }
        if (typeof msg.receiverAudio === 'boolean') {
          if (direction === 'A_to_B') {
            setPartB((prev) => ({ ...prev, audioOutput: msg.receiverAudio! }));
          } else {
            setPartA((prev) => ({ ...prev, includeAudio: msg.receiverAudio! }));
          }
        }
      }

      if (msg.type === 'DISCOVER' && fixedRole !== 'sender' && partB.visibleOffline) {
        channel.postMessage({
          type: 'ANNOUNCE',
          tabId: tabIdRef.current,
          peerId: 'live-part-b',
          peerName: partB.pcName,
          hostLabel: partB.hostLabel,
          ipAddress: partB.localIp,
          transport: 'hotspot',
          role: 'windows',
          timestamp: Date.now(),
        } satisfies LinkBroadcastMessage);
      }

      if (msg.type === 'ANNOUNCE' && fixedRole !== 'receiver' && msg.peerId) {
        const announced: DiscoveredPeer = {
          id: msg.peerId,
          name: msg.peerName || 'Windows PC Receiver',
          hostLabel: msg.hostLabel || 'STUDIO-WIN11',
          ipAddress: msg.ipAddress || '192.168.43.128',
          port: 8765,
          transport: msg.transport || 'hotspot',
          role: msg.role || 'windows',
          isLiveLocal: true,
          resolution: '1080p',
          supportsAudio: true,
        };
        setDiscoveredPeers((prev) =>
          prev.some((item) => item.id === announced.id)
            ? prev.map((item) => (item.id === announced.id ? announced : item))
            : [announced, ...prev]
        );
      }

      if (msg.type === 'PAIR_REQUEST' && fixedRole !== 'sender') {
        if (!partB.visibleOffline && msg.role === 'android') return;
        const incomingPeer: DiscoveredPeer = {
          id: msg.peerId || 'remote-peer',
          name: msg.peerName || 'Android Phone',
          hostLabel: msg.hostLabel || 'ANDROID-SENDER',
          ipAddress: msg.ipAddress || '192.168.43.101',
          port: 8765,
          transport: msg.transport || 'hotspot',
          role: msg.role || 'android',
          isLiveLocal: true,
          resolution: '1080p',
          supportsAudio: true,
        };
        if (typeof msg.senderAudio === 'boolean') {
          setPartA((prev) => ({ ...prev, includeAudio: msg.senderAudio! }));
        }
        setConnectedPeer(incomingPeer);
        setConnectingPeerId(null);
        setStatus('connected');

        channel.postMessage({
          type: 'PAIR_ACCEPT',
          tabId: tabIdRef.current,
          peerId: 'live-part-b',
          peerName: partB.pcName,
          receiverAudio: partB.audioOutput,
          timestamp: Date.now(),
        } satisfies LinkBroadcastMessage);
      }

      if (msg.type === 'PAIR_ACCEPT' && fixedRole !== 'receiver') {
        if (typeof msg.receiverAudio === 'boolean') {
          setPartB((prev) => ({ ...prev, audioOutput: msg.receiverAudio! }));
        }
        setStatus('connected');
        setConnectingPeerId(null);
      }

      if (msg.type === 'STOP_MIRROR') {
        stopScreenCapture();
        setStatus('idle');
        setConnectedPeer(null);
        setConnectingPeerId(null);
        setElapsedSeconds(0);
      }
    };

    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [
    clearScanTimers,
    direction,
    fixedRole,
    partB.audioOutput,
    partB.hostLabel,
    partB.localIp,
    partB.pcName,
    partB.visibleOffline,
    stopScreenCapture,
  ]);

  // Update document title dynamically
  useEffect(() => {
    if (viewMode === 'partA') {
      document.title = isPartASending
        ? 'Free Mirroring — Part A Sending'
        : 'Free Mirroring — Part A Receiving';
    } else if (viewMode === 'partB') {
      document.title = isPartBSending
        ? 'Free Mirroring — Part B Sending'
        : 'Free Mirroring Receiver — Part B';
    } else {
      document.title =
        direction === 'A_to_B'
          ? 'Free Mirroring · A Sending → B Receiving'
          : 'Free Mirroring · B Sending → A Receiving';
    }
  }, [direction, isPartASending, isPartBSending, viewMode]);

  // Session duration timer
  useEffect(() => {
    if (status !== 'connected') {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((sec) => sec + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  // Smooth live audio visualizer readout when connected and not reading live AudioContext
  useEffect(() => {
    if (!isAudioLive) {
      if (!isCapturingScreen) setAudioLevel(0);
      setAudioBars(Array.from({ length: 16 }, () => 10));
      return;
    }
    const interval = window.setInterval(() => {
      const nextLevel = isCapturingScreen
        ? undefined
        : 28 + Math.round(Math.random() * 44);
      if (nextLevel !== undefined) setAudioLevel(nextLevel);
      setAudioBars(
        Array.from({ length: 16 }, (_, idx) => {
          const centerWeight = 1 - Math.abs(idx - 7.5) / 10;
          return Math.max(
            14,
            Math.min(100, Math.round(centerWeight * 55 + Math.random() * 45))
          );
        })
      );
    }, 190);
    return () => window.clearInterval(interval);
  }, [isAudioLive, isCapturingScreen]);

  // Keep live audio track muted/unmuted in sync with sender audio toggle
  useEffect(() => {
    if (!captureStream) return;
    captureStream.getAudioTracks().forEach((track) => {
      track.enabled = senderAudioOn;
    });
  }, [captureStream, senderAudioOn]);

  // Cleanup timers and streams on unmount
  useEffect(() => {
    return () => {
      clearScanTimers();
      if (connectTimerRef.current !== null) {
        window.clearTimeout(connectTimerRef.current);
      }
      stopScreenCapture();
    };
  }, [clearScanTimers, stopScreenCapture]);

  // Swap who sends and who receives!
  const swapDirection = useCallback(() => {
    const next: MirrorDirection = direction === 'A_to_B' ? 'B_to_A' : 'A_to_B';
    clearScanTimers();
    if (connectTimerRef.current !== null) {
      window.clearTimeout(connectTimerRef.current);
      connectTimerRef.current = null;
    }
    stopScreenCapture();
    setDirectionState(next);
    setStatus('idle');
    setHasScanned(false);
    setDiscoveredPeers([]);
    setConnectedPeer(null);
    setConnectingPeerId(null);
    setCaptureError(null);
    setElapsedSeconds(0);

    channelRef.current?.postMessage({
      type: 'DIRECTION_CHANGED',
      tabId: tabIdRef.current,
      direction: next,
      timestamp: Date.now(),
    } satisfies LinkBroadcastMessage);
  }, [clearScanTimers, direction, stopScreenCapture]);

  // Settings setters
  const setPartAIncludeAudio = useCallback(
    (next: boolean) => {
      setPartA((prev) => ({ ...prev, includeAudio: next }));
      channelRef.current?.postMessage({
        type: 'AUDIO_STATE_CHANGED',
        tabId: tabIdRef.current,
        senderAudio: direction === 'A_to_B' ? next : undefined,
        receiverAudio: direction === 'B_to_A' ? next : undefined,
        timestamp: Date.now(),
      } satisfies LinkBroadcastMessage);
    },
    [direction]
  );

  const setPartADeviceName = useCallback((deviceName: string) => {
    setPartA((prev) => ({ ...prev, deviceName: deviceName.slice(0, 32) }));
  }, []);

  const setPartATransport = useCallback((preferredTransport: TransportFilter) => {
    setPartA((prev) => ({ ...prev, preferredTransport }));
  }, []);

  const setPartAVisibleOffline = useCallback((visibleOffline: boolean) => {
    setPartA((prev) => ({ ...prev, visibleOffline }));
  }, []);

  const setPartBAudioOutput = useCallback(
    (next: boolean) => {
      setPartB((prev) => ({ ...prev, audioOutput: next }));
      channelRef.current?.postMessage({
        type: 'AUDIO_STATE_CHANGED',
        tabId: tabIdRef.current,
        senderAudio: direction === 'B_to_A' ? next : undefined,
        receiverAudio: direction === 'A_to_B' ? next : undefined,
        timestamp: Date.now(),
      } satisfies LinkBroadcastMessage);
    },
    [direction]
  );

  const setPartBVisibleOffline = useCallback((visibleOffline: boolean) => {
    setPartB((prev) => ({ ...prev, visibleOffline }));
  }, []);

  const setPartBPcName = useCallback((pcName: string) => {
    setPartB((prev) => ({ ...prev, pcName: pcName.slice(0, 36) }));
  }, []);

  // Scan for receivers (only discovers the live opposite device if its Visible Offline toggle is ON!)
  const startScan = useCallback(() => {
    if (status === 'connected' || status === 'connecting') return;
    clearScanTimers();
    setCaptureError(null);
    setHasScanned(true);
    setStatus('scanning');
    setDiscoveredPeers([]);

    channelRef.current?.postMessage({
      type: 'DISCOVER',
      tabId: tabIdRef.current,
      peerName: isPartASending ? partA.deviceName : partB.pcName,
      role: isPartASending ? 'android' : 'windows',
      timestamp: Date.now(),
    } satisfies LinkBroadcastMessage);

    const extras = isPartASending ? EXTRA_WINDOWS_PEERS : EXTRA_ANDROID_PEERS;
    const candidates: DiscoveredPeer[] = isReceiverVisible
      ? [liveTargetPeer, ...extras]
      : extras;

    const filter = isPartASending ? partA.preferredTransport : 'auto';
    const filtered =
      filter === 'auto'
        ? candidates
        : candidates.filter((peer) => peer.isLiveLocal || peer.transport === filter);

    filtered.forEach((peer, index) => {
      const timerId = window.setTimeout(() => {
        setDiscoveredPeers((prev) =>
          prev.some((existing) => existing.id === peer.id) ? prev : [...prev, peer]
        );
      }, 450 + index * 460);
      scanTimersRef.current.push(timerId);
    });

    const doneId = window.setTimeout(() => {
      setStatus((current) => (current === 'scanning' ? 'idle' : current));
    }, 450 + filtered.length * 460 + 250);
    scanTimersRef.current.push(doneId);
  }, [
    clearScanTimers,
    isPartASending,
    isReceiverVisible,
    liveTargetPeer,
    partA.preferredTransport,
    status,
  ]);

  const stopScan = useCallback(() => {
    clearScanTimers();
    setStatus((current) => (current === 'scanning' ? 'idle' : current));
  }, [clearScanTimers]);

  // Pair to a discovered peer
  const connectToPeer = useCallback(
    (peer: DiscoveredPeer) => {
      if (status === 'connecting') return;
      clearScanTimers();
      setCaptureError(null);
      setConnectingPeerId(peer.id);
      setStatus('connecting');

      if (connectTimerRef.current !== null) {
        window.clearTimeout(connectTimerRef.current);
      }

      channelRef.current?.postMessage({
        type: 'PAIR_REQUEST',
        tabId: tabIdRef.current,
        peerId: isPartASending ? 'live-part-a' : 'live-part-b',
        peerName: isPartASending ? partA.deviceName || 'Android Phone' : partB.pcName,
        hostLabel: isPartASending ? 'ANDROID-SENDER' : partB.hostLabel,
        ipAddress: isPartASending ? '192.168.43.101' : partB.localIp,
        transport: peer.transport,
        role: isPartASending ? 'android' : 'windows',
        senderAudio: senderAudioOn,
        timestamp: Date.now(),
      } satisfies LinkBroadcastMessage);

      connectTimerRef.current = window.setTimeout(() => {
        setConnectedPeer(peer);
        setConnectingPeerId(null);
        setStatus('connected');
        connectTimerRef.current = null;
      }, 550);
    },
    [
      clearScanTimers,
      isPartASending,
      partA.deviceName,
      partB.hostLabel,
      partB.localIp,
      partB.pcName,
      senderAudioOn,
      status,
    ]
  );

  // One-tap Test Local Pair (from Receiver side or Split view)
  const testLocalPair = useCallback(() => {
    connectToPeer(liveTargetPeer);
  }, [connectToPeer, liveTargetPeer]);

  // Disconnect / Stop Mirroring
  const stopMirroring = useCallback(() => {
    clearScanTimers();
    if (connectTimerRef.current !== null) {
      window.clearTimeout(connectTimerRef.current);
      connectTimerRef.current = null;
    }
    stopScreenCapture();
    setCaptureError(null);
    setConnectedPeer(null);
    setConnectingPeerId(null);
    setElapsedSeconds(0);
    setStatus('idle');

    channelRef.current?.postMessage({
      type: 'STOP_MIRROR',
      tabId: tabIdRef.current,
      timestamp: Date.now(),
    } satisfies LinkBroadcastMessage);
  }, [clearScanTimers, stopScreenCapture]);

  // Real browser screen capture from the active Sender -> displays live on Receiver 16:9 stage!
  const startLiveScreenShare = useCallback(async () => {
    setCaptureError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getDisplayMedia
    ) {
      setCaptureError(
        'Direct screen capture is unavailable in this browser context. Offline link pairing remains active.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 60 },
        },
        audio: senderAudioOn,
      });

      stream.getVideoTracks().forEach((track) => {
        track.onended = () => {
          stopScreenCapture();
        };
      });

      setCaptureStream(stream);
      setIsCapturingScreen(true);

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length > 0 && 'AudioContext' in window) {
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);
        const bins = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteFrequencyData(bins);
          let sum = 0;
          for (let i = 0; i < bins.length; i++) sum += bins[i];
          setAudioLevel(Math.min(100, Math.round((sum / bins.length / 140) * 100)));
          audioFrameRef.current = window.requestAnimationFrame(tick);
        };
        tick();
      }
    } catch (err) {
      const message =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Screen capture was cancelled. The paired offline link stays active.'
          : 'This browser frame blocked screen capture. The paired offline link stays active.';
      setCaptureError(message);
    }
  }, [senderAudioOn, stopScreenCapture]);

  const senderLabel = isPartASending
    ? partA.deviceName || 'Android Phone'
    : partB.pcName;
  const receiverLabel = isPartASending
    ? connectedPeer?.name || partB.pcName
    : connectedPeer?.name || partA.deviceName || 'Android Phone';

  return {
    viewMode,
    setViewMode,
    direction,
    swapDirection,
    isPartASending,
    isPartBSending,
    partA,
    partB,
    status,
    hasScanned,
    discoveredPeers,
    connectedPeer,
    connectingPeerId,
    elapsedSeconds,
    captureStream,
    captureError,
    isCapturingScreen,
    senderAudioOn,
    receiverAudioOn,
    isAudioLive,
    isReceiverVisible,
    audioLevel,
    audioBars,
    senderLabel,
    receiverLabel,
    setPartAIncludeAudio,
    setPartADeviceName,
    setPartATransport,
    setPartAVisibleOffline,
    setPartBAudioOutput,
    setPartBVisibleOffline,
    setPartBPcName,
    startScan,
    stopScan,
    connectToPeer,
    testLocalPair,
    stopMirroring,
    startLiveScreenShare,
    stopScreenCapture,
  };
}
