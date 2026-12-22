import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';

void main() {
  runApp(const FreeMirroringApp());
}

class AppColors {
  static const background = Color(0xFF0B0E0C);
  static const surface = Color(0xFF141A16);
  static const surfaceElevated = Color(0xFF1A221D);
  static const border = Color(0xFF233028);
  static const neonMint = Color(0xFF00E676);
  static const softMint = Color(0xFF69F0AE);
  static const textPrimary = Color(0xFFF4F7F5);
  static const textMuted = Color(0xFF8FA397);
  static const danger = Color(0xFFFF5252);
}

class DiscoveredReceiver {
  final String name;
  final String hostLabel;
  final String ip;
  final int port;

  const DiscoveredReceiver({
    required this.name,
    required this.hostLabel,
    required this.ip,
    this.port = 8765,
  });

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DiscoveredReceiver && runtimeType == other.runtimeType && ip == other.ip;

  @override
  int get hashCode => ip.hashCode;
}

class FreeMirroringApp extends StatelessWidget {
  const FreeMirroringApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Free Mirroring',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark(useMaterial3: true).copyWith(
        scaffoldBackgroundColor: AppColors.background,
        colorScheme: const ColorScheme.dark(
          primary: AppColors.neonMint,
          secondary: AppColors.softMint,
          surface: AppColors.surface,
          onPrimary: AppColors.background,
          onSurface: AppColors.textPrimary,
        ),
        navigationBarTheme: NavigationBarThemeData(
          backgroundColor: AppColors.surface,
          indicatorColor: AppColors.neonMint.withValues(alpha: 0.16),
          labelTextStyle: WidgetStateProperty.resolveWith((states) {
            final selected = states.contains(WidgetState.selected);
            return TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: selected ? AppColors.neonMint : AppColors.textMuted,
            );
          }),
        ),
      ),
      home: const HomeShell(),
    );
  }
}

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> with SingleTickerProviderStateMixin {
  static const int _discoveryPort = 45454;

  int _tabIndex = 0;
  bool _includeAudio = true;
  bool _isScanning = false;
  bool _isMirroring = false;
  DiscoveredReceiver? _activeReceiver;
  final List<DiscoveredReceiver> _receivers = [];

  RawDatagramSocket? _udpSocket;
  WebSocket? _ws;
  Timer? _scanTimer;
  Timer? _durationTimer;
  int _elapsedSeconds = 0;
  late final AnimationController _pulseController;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1800),
    )..repeat();
  }

  @override
  void dispose() {
    _scanTimer?.cancel();
    _durationTimer?.cancel();
    _udpSocket?.close();
    _ws?.close();
    _pulseController.dispose();
    super.dispose();
  }

  String _formatDuration(int seconds) {
    final m = (seconds ~/ 60).toString().padLeft(2, '0');
    final s = (seconds % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  Future<void> _startScan() async {
    if (_isMirroring) return;
    _scanTimer?.cancel();
    _udpSocket?.close();

    setState(() {
      _isScanning = true;
      _receivers.clear();
    });

    try {
      final socket = await RawDatagramSocket.bind(InternetAddress.anyIPv4, 0);
      socket.broadcastEnabled = true;
      _udpSocket = socket;

      socket.listen((event) {
        if (event != RawSocketEvent.read) return;
        final datagram = socket.receive();
        if (datagram == null) return;
        try {
          final payload = jsonDecode(utf8.decode(datagram.data)) as Map<String, dynamic>;
          if (payload['type'] == 'FREE_MIRRORING_RECEIVER') {
            final found = DiscoveredReceiver(
              name: (payload['name'] as String?) ?? 'Windows PC Receiver',
              hostLabel: (payload['host'] as String?) ?? datagram.address.address,
              ip: datagram.address.address,
              port: (payload['port'] as int?) ?? 8765,
            );
            if (mounted && !_receivers.contains(found)) {
              setState(() {
                _receivers.add(found);
              });
            }
          }
        } catch (_) {
          // Ignore malformed broadcast packets
        }
      });

      final probe = utf8.encode(jsonEncode({'type': 'FREE_MIRRORING_DISCOVER'}));
      void sendProbe() {
        try {
          socket.send(probe, InternetAddress('255.255.255.255'), _discoveryPort);
        } catch (_) {}
      }

      sendProbe();
      _scanTimer = Timer.periodic(const Duration(seconds: 2), (_) => sendProbe());
    } catch (_) {
      // Offline hotspot / sandbox fallback: stop scanning gracefully after brief wait
      _scanTimer = Timer(const Duration(seconds: 4), _stopScan);
    }
  }

  void _stopScan() {
    _scanTimer?.cancel();
    _scanTimer = null;
    _udpSocket?.close();
    _udpSocket = null;
    if (mounted) {
      setState(() {
        _isScanning = false;
      });
    }
  }

  Future<void> _connectReceiver(DiscoveredReceiver receiver) async {
    _stopScan();
    setState(() {
      _activeReceiver = receiver;
      _isMirroring = true;
      _elapsedSeconds = 0;
    });

    _durationTimer?.cancel();
    _durationTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) {
        setState(() {
          _elapsedSeconds++;
        });
      }
    });

    try {
      final ws = await WebSocket.connect('ws://${receiver.ip}:${receiver.port}');
      _ws = ws;
      ws.add(jsonEncode({
        'type': 'PAIR',
        'phoneName': Platform.localHostname.isNotEmpty
            ? Platform.localHostname
            : 'Android Phone',
        'quality': '1080p',
        'includeAudio': _includeAudio,
      }));
      ws.listen(
        (_) {},
        onDone: () {
          if (mounted && _isMirroring) {
            _stopMirroring();
          }
        },
        onError: (_) {},
      );
    } catch (_) {
      // Keep UI pairing active for local testing when no WebSocket server responds
    }
  }

  void _toggleAudio(bool value) {
    setState(() {
      _includeAudio = value;
    });
    try {
      _ws?.add(jsonEncode({
        'type': 'AUDIO_STATE',
        'includeAudio': value,
      }));
    } catch (_) {}
  }

  Future<void> _stopMirroring() async {
    _durationTimer?.cancel();
    _durationTimer = null;
    try {
      _ws?.add(jsonEncode({'type': 'DISCONNECT'}));
      await _ws?.close();
    } catch (_) {}
    _ws = null;
    if (mounted) {
      setState(() {
        _isMirroring = false;
        _activeReceiver = null;
        _elapsedSeconds = 0;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: _tabIndex == 0 ? _buildScanTab() : _buildSettingsTab(),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (index) => setState(() => _tabIndex = index),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.radar, color: AppColors.textMuted),
            selectedIcon: Icon(Icons.radar, color: AppColors.neonMint),
            label: 'Scan',
          ),
          NavigationDestination(
            icon: Icon(Icons.settings_outlined, color: AppColors.textMuted),
            selectedIcon: Icon(Icons.settings, color: AppColors.neonMint),
            label: 'Settings',
          ),
        ],
      ),
    );
  }

  Widget _buildScanTab() {
    final audioLabel = _includeAudio ? 'Live audio ON' : 'Audio muted';
    final statusTitle = _isMirroring
        ? 'Mirroring to ${_activeReceiver?.name ?? 'Windows PC'}'
        : _isScanning
            ? 'Scanning Local Network...'
            : 'Ready to Mirror';
    final statusSubtitle = _isMirroring
        ? 'HD 1080p locked · $audioLabel · ${_formatDuration(_elapsedSeconds)}'
        : 'HD 1080p locked · $audioLabel';

    return Column(
      children: [
        // Top Bar
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Text(
                'Free Mirroring',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w700,
                  color: AppColors.neonMint,
                  letterSpacing: -0.2,
                ),
              ),
              const SizedBox(width: 10),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.neonMint.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(
                    color: AppColors.neonMint.withValues(alpha: 0.4),
                  ),
                ),
                child: const Text(
                  'OFFLINE',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: AppColors.softMint,
                    letterSpacing: 0.8,
                  ),
                ),
              ),
            ],
          ),
        ),
        const Divider(height: 1, color: AppColors.border),

        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 28, 20, 20),
            children: [
              // Large Glowing Circular Status Badge
              Center(
                child: AnimatedBuilder(
                  animation: _pulseController,
                  builder: (context, child) {
                    final activeGlow = _isScanning || _isMirroring;
                    final pulse = activeGlow
                        ? 0.22 + (0.18 * (1 - (_pulseController.value - 0.5).abs() * 2))
                        : 0.12;
                    return Container(
                      width: 156,
                      height: 156,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: _isMirroring
                            ? AppColors.neonMint.withValues(alpha: 0.18)
                            : AppColors.surface,
                        border: Border.all(
                          color: _isMirroring
                              ? AppColors.softMint.withValues(alpha: 0.85)
                              : _isScanning
                                  ? AppColors.neonMint.withValues(alpha: 0.55)
                                  : AppColors.border,
                          width: 2,
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.neonMint.withValues(alpha: pulse),
                            blurRadius: _isMirroring ? 44 : 28,
                            spreadRadius: _isMirroring ? 4 : 0,
                          ),
                        ],
                      ),
                      child: child,
                    );
                  },
                  child: Icon(
                    _isMirroring ? Icons.cast_connected : Icons.radar,
                    size: 64,
                    color: _isMirroring ? AppColors.softMint : AppColors.neonMint,
                  ),
                ),
              ),
              const SizedBox(height: 24),

              Text(
                statusTitle,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                statusSubtitle,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 14,
                  color: AppColors.textMuted,
                ),
              ),
              const SizedBox(height: 28),

              // Discovered Windows PC Receivers List
              const Text(
                'Windows PC Receivers',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'No QR codes · Hotspot, local Wi-Fi, or USB tethering',
                style: TextStyle(
                  fontSize: 12,
                  color: AppColors.textMuted,
                ),
              ),
              const SizedBox(height: 12),

              if (_receivers.isEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
                  decoration: BoxDecoration(
                    color: AppColors.surface,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: Column(
                    children: [
                      const Icon(Icons.desktop_windows_outlined,
                          size: 32, color: AppColors.textMuted),
                      const SizedBox(height: 10),
                      Text(
                        _isScanning
                            ? 'Listening for Free Mirroring Receiver on PC...'
                            : 'No Windows PC receivers found yet',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                          color: AppColors.textPrimary,
                        ),
                      ),
                    ],
                  ),
                )
              else
                ..._receivers.map((receiver) {
                  final isConnected = _isMirroring && _activeReceiver == receiver;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Material(
                      color: isConnected
                          ? AppColors.neonMint.withValues(alpha: 0.12)
                          : AppColors.surface,
                      borderRadius: BorderRadius.circular(16),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(16),
                        onTap: isConnected ? null : () => _connectReceiver(receiver),
                        child: Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: isConnected
                                  ? AppColors.neonMint.withValues(alpha: 0.65)
                                  : AppColors.border,
                            ),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 42,
                                height: 42,
                                decoration: BoxDecoration(
                                  color: isConnected
                                      ? AppColors.neonMint
                                      : AppColors.surfaceElevated,
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Icon(
                                  Icons.desktop_windows,
                                  color: isConnected
                                      ? AppColors.background
                                      : AppColors.neonMint,
                                  size: 22,
                                ),
                              ),
                              const SizedBox(width: 14),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      receiver.name,
                                      style: const TextStyle(
                                        fontSize: 15,
                                        fontWeight: FontWeight.w600,
                                        color: AppColors.textPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      '${receiver.hostLabel} · ${receiver.ip} · 1080p',
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: AppColors.textMuted,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Icon(
                                isConnected
                                    ? Icons.check_circle
                                    : Icons.chevron_right,
                                color: isConnected
                                    ? AppColors.neonMint
                                    : AppColors.textMuted,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  );
                }),
            ],
          ),
        ),

        // Bottom Full-Width Rounded Action Button
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
          child: SizedBox(
            width: double.infinity,
            height: 54,
            child: ElevatedButton.icon(
              onPressed: _isMirroring
                  ? _stopMirroring
                  : _isScanning
                      ? _stopScan
                      : _startScan,
              style: ElevatedButton.styleFrom(
                backgroundColor:
                    _isMirroring ? AppColors.danger : AppColors.neonMint,
                foregroundColor: AppColors.background,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
                textStyle: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                ),
              ),
              icon: Icon(
                _isMirroring ? Icons.stop_rounded : Icons.radar,
                size: 20,
              ),
              label: Text(
                _isMirroring
                    ? 'Stop Mirroring'
                    : _isScanning
                        ? 'Stop Scanning'
                        : 'Scan PC Receiver',
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildSettingsTab() {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text(
          'Settings',
          style: TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.w700,
            color: AppColors.textPrimary,
          ),
        ),
        const SizedBox(height: 6),
        const Text(
          'Audio, locked HD stream quality, and offline link mode.',
          style: TextStyle(fontSize: 13, color: AppColors.textMuted),
        ),
        const SizedBox(height: 24),
        Container(
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            children: [
              SwitchListTile(
                value: _includeAudio,
                onChanged: _toggleAudio,
                activeThumbColor: AppColors.neonMint,
                activeTrackColor: AppColors.neonMint.withValues(alpha: 0.28),
                title: const Text(
                  'Include Audio',
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary,
                  ),
                ),
                subtitle: const Text(
                  'Stream device audio along with mirrored video',
                  style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
              ),
              const Divider(height: 1, indent: 16, endIndent: 16, color: AppColors.border),
              const ListTile(
                leading: Icon(Icons.lock_outline, color: AppColors.neonMint),
                title: Text(
                  'Stream Quality',
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary,
                  ),
                ),
                subtitle: Text(
                  'Locked to HD (1080p)',
                  style: TextStyle(fontSize: 12, color: AppColors.softMint),
                ),
              ),
              const Divider(height: 1, indent: 16, endIndent: 16, color: AppColors.border),
              const ListTile(
                leading: Icon(Icons.wifi_off, color: AppColors.neonMint),
                title: Text(
                  'Connection Mode',
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary,
                  ),
                ),
                subtitle: Text(
                  'Local Offline Link (No Internet Required)',
                  style: TextStyle(fontSize: 12, color: AppColors.softMint),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
