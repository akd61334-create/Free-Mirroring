export type ViewMode = 'partA' | 'partB' | 'split';

export type MirrorDirection = 'A_to_B' | 'B_to_A';

export type AppTab = 'scan' | 'settings';

export type LinkStatus = 'idle' | 'scanning' | 'connecting' | 'connected';

export type LocalTransport = 'hotspot' | 'wifi' | 'usb';

export type TransportFilter = 'auto' | LocalTransport;

export interface DiscoveredPeer {
  id: string;
  name: string;
  hostLabel: string;
  ipAddress: string;
  port: number;
  transport: LocalTransport;
  role: 'android' | 'windows';
  isLiveLocal?: boolean;
  resolution: '1080p';
  supportsAudio: boolean;
}

export interface PartASettings {
  includeAudio: boolean;
  deviceName: string;
  preferredTransport: TransportFilter;
  visibleOffline: boolean;
}

export interface PartBSettings {
  pcName: string;
  hostLabel: string;
  localIp: string;
  visibleOffline: boolean;
  audioOutput: boolean;
}

export interface LinkBroadcastMessage {
  type:
    | 'DIRECTION_CHANGED'
    | 'DISCOVER'
    | 'ANNOUNCE'
    | 'PAIR_REQUEST'
    | 'PAIR_ACCEPT'
    | 'AUDIO_STATE_CHANGED'
    | 'STOP_MIRROR';
  tabId: string;
  direction?: MirrorDirection;
  peerName?: string;
  peerId?: string;
  role?: 'android' | 'windows';
  ipAddress?: string;
  hostLabel?: string;
  transport?: LocalTransport;
  senderAudio?: boolean;
  receiverAudio?: boolean;
  timestamp: number;
}
