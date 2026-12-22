import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';

void main() {
  runApp(const FreeMirroringReceiverApp());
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

class FreeMirroringReceiverApp extends StatelessWidget {
  const FreeMirroringReceiverApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Free Mirroring Receiver',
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
      ),
      home: const ReceiverDesktopScreen(),
    );
  }
}

class ReceiverDesktopScreen extends StatefulWidget {
  const ReceiverDesktopScreen({super.key});

  @override
  State<ReceiverDesktopScreen> createState() => _ReceiverDesktopScreenState();
}

class _ReceiverDesktopScreenState extends State<ReceiverDesktopScreen>
    with SingleTickerProviderStateMixin {
  static const int _discoveryPort = 45454;
  static const int _wsPort = 8765;
  static const String _pcName = 'Windows PC Receiver';

  bool _visibleOffline = true;
  bool _audioOutput = true;
  bool _senderAudioEnabled = true;
  bool _isConnected = false;
  String _connectedPhoneName = '';
  final String _localHost = Platform.localHostname.isNotEmpty
      ? Platform.localHostname
      : 'WINDOWS-PC';
  String _localIp = 'Local Network';
  int _elapsedSeconds = 0;

  RawDatagramSocket? _udpSocket;
  HttpServer? _httpServer;
  WebSocket? _activeClient;
  Timer? _durationTimer;
  late final AnimationController _pulseController;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2000),
    )..repeat();
    _resolveLocalIp();
    _startLocalServers();
  }

  @override
  void dispose() {
    _durationTimer?.cancel();
    _activeClient?.close();
    _httpServer?.close(force: true);
    _udpSocket?.close();
    _pulseController.dispose();
    super.dispose();
  }

  Future<void> _resolveLocalIp() async {
    try {
      final interfaces = await NetworkInterface.list(
        type: InternetAddressType.IPv4,
        includeLoopback: false,
      );
      if (interfaces.isNotEmpty && interfaces.first.addresses.isNotEmpty) {
        if (mounted) {
          setState(() {
            _localIp = interfaces.first.addresses.first.address;
          });
        }
      }
    } catch (_) {}
  }

  Future<void> _startLocalServers() async {
    try {
      final udp = await RawDatagramSocket.bind(
        InternetAddress.anyIPv4,
        _discoveryPort,
        reuseAddress: true,
      );
      _udpSocket = udp;
      udp.listen((event) {
        if (event != RawSocketEvent.read || !_visibleOffline) return;
        final datagram = udp.receive();
        if (datagram == null) return;
        try {
          final payload =
              jsonDecode(utf8.decode(datagram.data)) as Map<String, dynamic>;
          if (payload['type'] == 'FREE_MIRRORING_DISCOVER') {
            final reply = utf8.encode(jsonEncode({
              'type': 'FREE_MIRRORING_RECEIVER',
              'name': _pcName,
              'host': _localHost,
              'port': _wsPort,
              'quality': '1080p',
            }));
            udp.send(reply, datagram.address, datagram.port);
          }
        } catch (_) {}
      });
    } catch (_) {}

    try {
      final server = await HttpServer.bind(InternetAddress.anyIPv4, _wsPort);
      _httpServer = server;
      server.listen((req) async {
        if (!WebSocketTransformer.isUpgradeRequest(req)) {
          req.response.statusCode = HttpStatus.badRequest;
          await req.response.close();
          return;
        }
        final socket = await WebSocketTransformer.upgrade(req);
        _activeClient?.close();
        _activeClient = socket;

        socket.listen(
          (raw) {
            try {
              final data = jsonDecode(raw as String) as Map<String, dynamic>;
              final type = data['type'] as String?;
              if (type == 'PAIR' && mounted) {
                setState(() {
                  _isConnected = true;
                  _connectedPhoneName =
                      (data['phoneName'] as String?) ?? 'Android Phone';
                  _senderAudioEnabled =
                      (data['includeAudio'] as bool?) ?? true;
                  _elapsedSeconds = 0;
                });
                _startTimer();
              } else if (type == 'AUDIO_STATE' && mounted) {
                setState(() {
                  _senderAudioEnabled =
                      (data['includeAudio'] as bool?) ?? true;
                });
              } else if (type == 'DISCONNECT' && mounted) {
                _disconnect();
              }
            } catch (_) {}
          },
          onDone: () {
            if (mounted && _isConnected) _disconnect();
          },
          onError: (_) {},
        );
      });
    } catch (_) {}
  }

  void _startTimer() {
    _durationTimer?.cancel();
    _durationTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) {
        setState(() => _elapsedSeconds++);
      }
    });
  }

  void _testLocalPair() {
    setState(() {
      _isConnected = true;
      _connectedPhoneName = 'Android Phone';
      _senderAudioEnabled = true;
      _elapsedSeconds = 0;
    });
    _startTimer();
  }

  void _disconnect() {
    _durationTimer?.cancel();
    _durationTimer = null;
    try {
      _activeClient?.close();
    } catch (_) {}
    _activeClient = null;
    if (mounted) {
      setState(() {
        _isConnected = false;
        _connectedPhoneName = '';
        _elapsedSeconds = 0;
      });
    }
  }

  String _formatDuration(int seconds) {
    final m = (seconds ~/ 60).toString().padLeft(2, '0');
    final s = (seconds % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  @override
  Widget build(BuildContext context) {
    final audioActive = _isConnected && _audioOutput && _senderAudioEnabled;
    final audioStatus = !_audioOutput
        ? 'Audio output muted'
        : !_senderAudioEnabled
            ? 'Phone audio muted'
            : 'Audio active';

    return Scaffold(
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(60),
        child: Container(
          decoration: const BoxDecoration(
            color: AppColors.background,
            border: Border(bottom: BorderSide(color: AppColors.border)),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Row(
            children: [
              const Text(
                'Free Mirroring Receiver',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: AppColors.neonMint,
                ),
              ),
              const SizedBox(width: 14),
              _buildPill('HD 1080p', highlighted: false),
              const SizedBox(width: 8),
              _buildPill('OFFLINE LINK', highlighted: true),
              const Spacer(),
              Icon(
                _audioOutput ? Icons.volume_up : Icons.volume_off,
                color: _audioOutput ? AppColors.neonMint : AppColors.textMuted,
                size: 20,
              ),
              const SizedBox(width: 6),
              Switch(
                value: _audioOutput,
                activeThumbColor: AppColors.neonMint,
                activeTrackColor: AppColors.neonMint.withValues(alpha: 0.28),
                onChanged: (val) => setState(() => _audioOutput = val),
              ),
            ],
          ),
        ),
      ),
      body: Row(
        children: [
          // Left / Center: Large 16:9 Display Stage
          Expanded(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: AspectRatio(
                  aspectRatio: 16 / 9,
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 260),
                    decoration: BoxDecoration(
                      color: _isConnected
                          ? const Color(0xFF101813)
                          : AppColors.surface,
                      borderRadius: BorderRadius.circular(24),
                      border: Border.all(
                        color: _isConnected
                            ? AppColors.neonMint.withValues(alpha: 0.8)
                            : AppColors.border,
                        width: _isConnected ? 2 : 1,
                      ),
                      boxShadow: [
                        if (_isConnected)
                          BoxShadow(
                            color: AppColors.neonMint.withValues(alpha: 0.22),
                            blurRadius: 56,
                            spreadRadius: 2,
                          ),
                      ],
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        AnimatedBuilder(
                          animation: _pulseController,
                          builder: (context, child) {
                            final glow = (_isConnected || _visibleOffline)
                                ? 0.16 +
                                    0.18 *
                                        (1 -
                                            (_pulseController.value - 0.5)
                                                    .abs() *
                                                2)
                                : 0.0;
                            return Container(
                              width: 136,
                              height: 136,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: _isConnected
                                    ? AppColors.neonMint.withValues(alpha: 0.2)
                                    : AppColors.background,
                                border: Border.all(
                                  color: _isConnected
                                      ? AppColors.softMint
                                      : _visibleOffline
                                          ? AppColors.neonMint
                                              .withValues(alpha: 0.5)
                                          : AppColors.border,
                                  width: 2,
                                ),
                                boxShadow: [
                                  if (glow > 0)
                                    BoxShadow(
                                      color: AppColors.neonMint
                                          .withValues(alpha: glow),
                                      blurRadius: _isConnected ? 42 : 28,
                                    ),
                                ],
                              ),
                              child: child,
                            );
                          },
                          child: Icon(
                            _isConnected ? Icons.cast_connected : Icons.radar,
                            size: 56,
                            color: _isConnected
                                ? AppColors.softMint
                                : _visibleOffline
                                    ? AppColors.neonMint
                                    : AppColors.textMuted,
                          ),
                        ),
                        const SizedBox(height: 22),
                        Text(
                          _isConnected
                              ? 'Receiving from $_connectedPhoneName'
                              : _visibleOffline
                                  ? 'Waiting for Android Device...'
                                  : 'Hidden from Local Discovery',
                          style: const TextStyle(
                            fontSize: 26,
                            fontWeight: FontWeight.w700,
                            color: AppColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          _isConnected
                              ? 'HD 1080p · $audioStatus · ${_formatDuration(_elapsedSeconds)}'
                              : '$_pcName · $_localHost · $_localIp',
                          style: TextStyle(
                            fontSize: 14,
                            color: audioActive
                                ? AppColors.softMint
                                : AppColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),

          // Fixed 300px Right Control Panel
          Container(
            width: 300,
            decoration: const BoxDecoration(
              color: AppColors.surface,
              border: Border(left: BorderSide(color: AppColors.border)),
            ),
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: _isConnected
                            ? AppColors.neonMint
                            : AppColors.surfaceElevated,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(
                        Icons.desktop_windows,
                        color: _isConnected
                            ? AppColors.background
                            : AppColors.neonMint,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            _pcName,
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            _isConnected
                                ? 'Connected'
                                : _visibleOffline
                                    ? 'Ready to scan'
                                    : 'Hidden',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: _isConnected
                                  ? AppColors.neonMint
                                  : _visibleOffline
                                      ? AppColors.softMint
                                      : AppColors.textMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),
                const Divider(height: 1, color: AppColors.border),
                const SizedBox(height: 12),

                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _visibleOffline,
                  activeThumbColor: AppColors.neonMint,
                  activeTrackColor: AppColors.neonMint.withValues(alpha: 0.28),
                  title: const Text(
                    'Visible Offline',
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  subtitle: const Text(
                    'Allow local discovery without internet',
                    style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                  ),
                  onChanged: (val) => setState(() => _visibleOffline = val),
                ),

                const SizedBox(height: 12),
                const Divider(height: 1, color: AppColors.border),
                const SizedBox(height: 16),

                _buildReadOnlyRow(
                  'Output Quality',
                  'Locked to HD 1080p',
                  Icons.lock_outline,
                ),
                const SizedBox(height: 16),
                _buildReadOnlyRow(
                  'Audio Output',
                  _audioOutput ? 'Included by default' : 'Muted',
                  _audioOutput ? Icons.volume_up : Icons.volume_off,
                ),

                const Spacer(),

                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: ElevatedButton.icon(
                    onPressed: _isConnected ? _disconnect : _testLocalPair,
                    style: ElevatedButton.styleFrom(
                      backgroundColor:
                          _isConnected ? AppColors.danger : AppColors.neonMint,
                      foregroundColor: AppColors.background,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                      textStyle: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    icon: Icon(
                      _isConnected ? Icons.link_off : Icons.power,
                      size: 18,
                    ),
                    label: Text(
                      _isConnected ? 'Disconnect' : 'Test Local Pair',
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPill(String text, {required bool highlighted}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: highlighted
            ? AppColors.neonMint.withValues(alpha: 0.14)
            : AppColors.surface,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(
          color: highlighted
              ? AppColors.neonMint.withValues(alpha: 0.4)
              : AppColors.border,
        ),
      ),
      child: Text(
        text,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: highlighted ? AppColors.softMint : AppColors.textPrimary,
          letterSpacing: 0.5,
        ),
      ),
    );
  }

  Widget _buildReadOnlyRow(String title, String subtitle, IconData icon) {
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                style: const TextStyle(
                  fontSize: 12,
                  color: AppColors.textMuted,
                ),
              ),
            ],
          ),
        ),
        Icon(icon, size: 18, color: AppColors.neonMint),
      ],
    );
  }
}
