const PATHS = {
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  draw: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4',
  fill: 'M4 4h16v16H4zM4 10h16M10 4v16',
  erase: 'M8 20h12M5 13l8-8 7 7-8 8H9z',
  move: 'M12 3v18M3 12h18M12 3 9 6M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
  shift: 'M3 5h8v14H3zM14 12h7M18 9l3 3-3 3',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  shrink: 'M19 11h-6V5M13 11l7-7M5 13h6v6M11 13l-7 7',
  fabric: 'M4 4c0 5 1 8 4 10 3-2 4-5 4-10M12 4c0 5 1 8 4 10 3-2 4-5 4-10M8 14v6M16 14v6',
  grid: 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16',
  hole: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M4 4l3 3M20 4l-3 3M4 20l3-3M20 20l-3-3',
  rope: 'M6 21c0-7 8-6 8-18M10 21c0-7 8-6 8-18',
  'braid-right': 'M7 21c0-6 10-5 10-9s-10-3-10-9M17 21c0-3-2-4.200-3.500-5.200M10.500 13.500C9 12.600 7 11.500 7 9.500M17 3c0 2-1 3.500-3 4.500',
  'braid-left': 'M17 21c0-6-10-5-10-9s10-3 10-9M7 21c0-3 2-4.200 3.500-5.200M13.500 13.500C15 12.600 17 11.500 17 9.500M7 3c0 2 1 3.500 3 4.500',
  mirror: 'M12 3v18M9 7 3 17h6zM15 7l6 10h-6z',
  select: 'M4 8V4h4M12 4h2M18 4h2v4M20 12v2M20 18v2h-4M12 20h-2M6 20H4v-4M4 12v-1',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  paste: 'M8 5H5v16h14V5h-3M8 3h8v4H8z',
  star: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17l-5.6 3.2 1.2-6.3L3 9.6l6.3-.8z',
  repeat: 'M4 11V9a3 3 0 0 1 3-3h13M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3',
  work: 'M5 4l11 13M19 4 8 17M4 3l2 2M20 3l-2 2M12 15a4 4 0 1 0 .01 0',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  photo: 'M4 7h4l2-3h4l2 3h4v13H4zM12 9.500a3.500 3.500 0 1 0 .01 0',
  ruler: 'M3 16 16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2',
  circles: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9M12 12h.01',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9.300 9.500a2.700 2.700 0 1 1 4.200 2.200c-1 .700-1.500 1.200-1.500 2.300M12 17h.010',
  share: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  library: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  folder: 'M3 6h6l2 3h10v10H3z',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
} as const

export type IconName = keyof typeof PATHS

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
)
