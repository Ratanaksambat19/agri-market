import type { ReactNode } from "react";

function icon(path: ReactNode, strokeWidth = 2) {
  return function Icon({ className = "size-6" }: { className?: string }) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        {path}
      </svg>
    );
  };
}

export const BackIcon = icon(<path d="M15 5l-7 7 7 7" />);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6L6 18" />);
export const ListIcon = icon(<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" />);
export const MenuIcon = icon(<path d="M4 6h16M4 12h16M4 18h16" />);
export const ClockIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const CheckIcon = icon(<path d="M5 13l4 4L19 7" />);
export const PinIcon = icon(
  <><path d="M12 21c4-4.5 7-7.8 7-11.2A7 7 0 005 9.8C5 13.2 8 16.5 12 21z" /><circle cx="12" cy="10" r="2.5" /></>,
);
export const WalletIcon = icon(<path d="M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-3v3M16 13.5h1" />);
export const UserIcon = icon(<><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c0-4 3-6.5 7.5-6.5s7.5 2.5 7.5 6.5" /></>);
export const ChatIcon = icon(<path d="M4 4h16v13H8.5L4 20.5z" />);
export const BoxIcon = icon(<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />);
export const BasketIcon = icon(<path d="M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6" />);
export const AlertIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16h.01" /></>);
export const InfoIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5h.01" /></>);
export const SearchIcon = icon(<><circle cx="11" cy="11" r="7" /><path d="M20.5 20.5L16 16" /></>);
export const PictureIcon = icon(
  <><rect x="3" y="4.5" width="18" height="15" rx="2" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="M3.5 17.5l5-4.5 3.5 3 3.5-3.5 5 4.5" /></>,
);
export const PlusIcon = icon(<path d="M12 6v12M6 12h12" />, 2.5);
export const DownloadIcon = icon(<path d="M12 4v11M7 11l5 5 5-5M5 20h14" />);
export const TruckIcon = icon(
  <path d="M2 6h12v10H2zM14 10h4l4 3v3h-8M7 19a2 2 0 100-4 2 2 0 000 4M18 19a2 2 0 100-4 2 2 0 000 4" />,
);
/** A code to scan. */
export const CodeIcon = icon(<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6M14 20h2" />);
export const MinusIcon = icon(<path d="M6 12h12" />, 2.5);
