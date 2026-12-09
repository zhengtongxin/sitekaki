/** Small line icons, drawn on a 24-unit grid. */
const PATHS: Record<string, string> = {
  hero: "M3 5h18v14H3zM7 10h7M7 14h4",
  about: "M5 6h14M5 10h14M5 14h14M5 18h8",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6",
  work: "M3 8h18v12H3zM9 8V5h6v3M3 13h18",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  tag: "M4 4h7l9 9-7 7-9-9zM8 8h.01",
  services: "M4 6h10M4 12h10M4 18h10M18 6h2M18 12h2M18 18h2",
  team: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 5.2a3 3 0 0 1 0 5.6M18 14.5a6 6 0 0 1 3 5.5",
  reviews: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z",
  gallery: "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5h.01",
  hours: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  contact: "M3 6h18v12H3zM3 7l9 6 9-6",
  legal: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6",
  announce: "M4 10v4h3l7 4V6l-7 4zM18 9a4 4 0 0 1 0 6",
  offer: "M3 12V4h8l10 10-8 8zM7.5 8.5h.01",
  trust: "M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  faq: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.500a2.5 2.5 0 1 1 3.5 2.300c-.700.4-1 .900-1 1.700M12 17h.01",
  locations: "M12 21s7-6.2 7-11.500a7 7 0 0 0-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  booking: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  pay: "M3 7h18v11H3zM3 11h18M7 15h3",
  shop: "M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.500l.800 2.2 2.2.800-2.2.800-.800 2.2-.800-2.2-2.2-.800 2.2-.800z",
  chat: "M4 5h16v11H9l-5 4z",
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  close: "M6 6l12 12M18 6L6 18",
  back: "M15 5l-7 7 7 7",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  undo: "M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12h-2",
  check: "M5 12.500l4.5 4.500L19 7",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  eyeOff: "M10.6 5.1A10.700 10.700 0 0 1 12 5c6.4 0 10 7 10 7a17.500 17.500 0 0 1-2.7 3.600M6.600 6.600C3.700 8.400 2 12 2 12s3.600 7 10 7a9.700 9.700 0 0 0 5.400-1.600M9.900 9.900a3 3 0 0 0 4.200 4.200M3 3l18 18",
};

export default function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] ?? PATHS.layers} />
    </svg>
  );
}
