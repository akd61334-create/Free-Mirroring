/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { useMirrorLink } from './hooks/useMirrorLink';
import { PartAPanel } from './components/PartAPanel';
import { PartBPanel } from './components/PartBPanel';

function isStandalonePartA(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname.toLowerCase();
  return (
    path === '/part-a' ||
    path === '/sender' ||
    params.get('app') === 'partA' ||
    params.get('mode') === 'partA' ||
    params.get('mode') === 'sender'
  );
}

export default function App() {
  const showPartA = isStandalonePartA();
  const link = useMirrorLink(showPartA ? 'sender' : 'receiver');

  useEffect(() => {
    document.title = showPartA ? 'Free Mirroring' : 'Free Mirroring Receiver';
  }, [showPartA]);

  if (showPartA) {
    return (
      <PartAPanel
        role="sending"
        standalone
        status={link.status}
        settings={link.partA}
        discoveredPeers={link.discoveredPeers}
        connectedPeer={link.connectedPeer}
        connectingPeerId={link.connectingPeerId}
        hasScanned={link.hasScanned}
        elapsedSeconds={link.elapsedSeconds}
        captureStream={link.captureStream}
        captureError={link.captureError}
        isCapturingScreen={link.isCapturingScreen}
        isAudioLive={link.isAudioLive}
        audioLevel={link.audioLevel}
        audioBars={link.audioBars}
        peerDisplayName={link.connectedPeer?.name || link.partB.pcName}
        onStartScan={link.startScan}
        onStopScan={link.stopScan}
        onSelectPeer={link.connectToPeer}
        onTestPair={link.testLocalPair}
        onStopMirroring={link.stopMirroring}
        onStartScreenShare={link.startLiveScreenShare}
        onStopScreenShare={link.stopScreenCapture}
        onToggleAudio={link.setPartAIncludeAudio}
        onDeviceNameChange={link.setPartADeviceName}
        onTransportChange={link.setPartATransport}
        onVisibleOfflineChange={link.setPartAVisibleOffline}
      />
    );
  }

  return (
    <PartBPanel
      role="receiving"
      standalone
      status={link.status}
      settings={link.partB}
      discoveredPeers={link.discoveredPeers}
      connectedPeer={link.connectedPeer}
      connectingPeerId={link.connectingPeerId}
      elapsedSeconds={link.elapsedSeconds}
      captureStream={link.captureStream}
      captureError={link.captureError}
      isCapturingScreen={link.isCapturingScreen}
      isAudioLive={link.isAudioLive}
      audioBars={link.audioBars}
      peerDisplayName={link.connectedPeer?.name || link.partA.deviceName || 'Android Phone'}
      onStartScan={link.startScan}
      onStopScan={link.stopScan}
      onSelectPeer={link.connectToPeer}
      onTestPair={link.testLocalPair}
      onDisconnect={link.stopMirroring}
      onStartScreenShare={link.startLiveScreenShare}
      onStopScreenShare={link.stopScreenCapture}
      onToggleAudioOutput={link.setPartBAudioOutput}
      onToggleVisibleOffline={link.setPartBVisibleOffline}
    />
  );
}
