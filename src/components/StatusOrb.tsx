import { Cast, Radar } from 'lucide-react';

interface StatusOrbProps {
  status: 'idle' | 'scanning' | 'connecting' | 'mirroring';
}

export function StatusOrb({ status }: StatusOrbProps) {
  const isScanning = status === 'scanning';
  const isConnecting = status === 'connecting';
  const isMirroring = status === 'mirroring';

  return (
    <div
      className="relative flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52"
      aria-hidden="true"
    >
      {/* Ambient outer halo */}
      <div
        className={`absolute inset-0 rounded-full transition-all duration-300 ${
          isMirroring
            ? 'bg-[#00E676]/20 blur-2xl animate-cast-breathe'
            : isScanning
              ? 'bg-[#00E676]/16 blur-xl'
              : isConnecting
                ? 'bg-[#69F0AE]/18 blur-xl animate-cast-breathe'
                : 'bg-[#00E676]/8 blur-xl'
        }`}
      />

      {/* Expanding pulse rings while scanning */}
      {(isScanning || isMirroring) && (
        <>
          <div className="animate-radar-pulse absolute inset-2 rounded-full border border-[#00E676]/45" />
          <div className="animate-radar-pulse-delayed absolute inset-2 rounded-full border border-[#69F0AE]/35" />
        </>
      )}

      {/* Rotating conic sweep ring while scanning */}
      {isScanning && (
        <div
          className="animate-radar-sweep absolute inset-1 rounded-full opacity-80"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg, transparent 275deg, rgba(0, 230, 118, 0.35) 345deg, rgba(105, 240, 174, 0.65) 360deg)',
            maskImage:
              'radial-gradient(circle, transparent 58%, black 59%, black 100%)',
            WebkitMaskImage:
              'radial-gradient(circle, transparent 58%, black 59%, black 100%)',
          }}
        />
      )}

      {/* Outer precision ring */}
      <div
        className={`absolute inset-3 rounded-full border transition-colors duration-300 ${
          isMirroring
            ? 'border-[#00E676]/70'
            : isScanning || isConnecting
              ? 'border-[#00E676]/45'
              : 'border-[#233028]'
        }`}
      />

      {/* Primary circular badge */}
      <div
        className={`relative flex h-28 w-28 items-center justify-center rounded-full border transition-all duration-300 sm:h-32 sm:w-32 ${
          isMirroring
            ? 'border-[#69F0AE]/80 bg-[#00E676]/18 shadow-[0_0_48px_rgba(0,230,118,0.34)]'
            : isScanning
              ? 'border-[#00E676]/60 bg-[#141A16] shadow-[0_0_32px_rgba(0,230,118,0.22)]'
              : isConnecting
                ? 'border-[#69F0AE]/55 bg-[#141A16] shadow-[0_0_28px_rgba(105,240,174,0.2)]'
                : 'border-[#25352B] bg-[#141A16] shadow-[0_0_24px_rgba(0,230,118,0.1)]'
        }`}
      >
        {isMirroring ? (
          <Cast
            className="h-12 w-12 text-[#00E676] sm:h-14 sm:w-14"
            strokeWidth={1.9}
          />
        ) : (
          <Radar
            className={`h-12 w-12 transition-colors duration-300 sm:h-14 sm:w-14 ${
              isScanning || isConnecting ? 'text-[#69F0AE]' : 'text-[#00E676]'
            }`}
            strokeWidth={1.75}
          />
        )}
      </div>
    </div>
  );
}
