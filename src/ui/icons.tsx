const PATHS = {
  upload: "M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15",
  check: "M5 12.5l4.5 4.5L19 7.5",
  calendar: "M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4",
  list: "M5 6h14M5 12h14M5 18h9",
  shield: "M12 3.5l7 2.8v5.4c0 4.2-2.9 7.4-7 9-4.1-1.6-7-4.8-7-9V6.3z",
  columns: "M4.5 5.5h15v13h-15zM9.5 5.5v13M14.5 5.5v13",
  file: "M7 3.5h7l4.5 4.5v12.5H7zM14 3.5V8h4.5",
  external: "M14 4.5h5.5V10M19.5 4.5L11 13M17.5 14v5.5h-13v-13H10",
  info: "M12 11v5.5M12 7.75h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  battery: "M3.5 8h14v8h-14zM20.5 10.75v2.5M7.5 11v2",
  compare: "M7.5 4v16M16.5 4v16M4.5 8l3-4 3 4M13.5 16l3 4 3-4",
  code: "M9 8l-4 4 4 4M15 8l4 4-4 4",
  sliders: "M5 7h9M18 7h1M5 17h1M10 17h9M14 4.5v5M10 14.5v5",
  qr: "M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM14 14h2.5v2.5H14zM18 18h1.5M14 19.5h.01M19.5 14v.01",
  edit: "M5 19l.7-3.7L16.6 4.4a1.5 1.5 0 0 1 2.1 0l.9.9a1.5 1.5 0 0 1 0 2.1L8.7 18.3z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
