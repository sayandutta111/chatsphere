interface ChatSphereLogoProps {
  size?: number;
  showText?: boolean;
  className?: string;
}

export default function ChatSphereLogo({
  size = 44,
  showText = false,
  className = "",
}: ChatSphereLogoProps) {
  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_8px_20px_rgba(124,58,237,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="chatsphere-logo-grad"
            x1="0"
            y1="0"
            x2="64"
            y2="64"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="50%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        <rect
          width="64"
          height="64"
          rx="16"
          fill="url(#chatsphere-logo-grad)"
        />
        <path
          d="M32 14C21.5066 14 13 21.6112 13 31C13 35.1088 14.6267 38.8794 17.3422 41.8241L14.5 49.5L23.2185 46.8195C25.8588 47.5844 28.8671 48 32 48C42.4934 48 51 40.3888 51 31C51 21.6112 42.4934 14 32 14Z"
          fill="#FFFFFF"
        />
        <circle cx="24.5" cy="31" r="2.75" fill="#6D28D9" />
        <circle cx="32" cy="31" r="2.75" fill="#6D28D9" />
        <circle cx="39.5" cy="31" r="2.75" fill="#6D28D9" />
      </svg>

      {showText && (
        <span className="text-xl font-bold tracking-tight text-white">
          ChatSphere
        </span>
      )}
    </div>
  );
}
