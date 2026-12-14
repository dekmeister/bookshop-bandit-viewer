/** Icons from the design boards. All decorative: aria-hidden, labels live on controls. */
import type { ComponentChildren, SVGAttributes } from 'preact';

type P = { size?: number; width?: number } & SVGAttributes<SVGSVGElement>;

const Svg = ({ size = 24, width = 2, children, ...rest }: P & { children: ComponentChildren }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width={width}
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    {children}
  </svg>
);

export const SearchIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Svg>
);
export const ScanIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M13.5 9v6M16 9v6" />
  </Svg>
);
export const BooksIcon = (p: P) => (
  <Svg width={1.8} {...p}>
    <path d="M5 4h4v16H5zM10 4h4v16h-4zM15.5 5l3.8-1 3 15.4-3.8 1z" />
  </Svg>
);
export const InfoIcon = (p: P) => (
  <Svg width={1.8} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </Svg>
);
export const CloseIcon = (p: P) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
export const TickIcon = (p: P) => (
  <Svg width={2.4} {...p}>
    <path d="m6 12.5 4 4L18 8" />
  </Svg>
);
export const DashIcon = (p: P) => (
  <Svg width={2.4} {...p}>
    <path d="M7 12h10" />
  </Svg>
);
export const QuestionIcon = (p: P) => (
  <Svg width={2.4} {...p}>
    <path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18h.01" />
  </Svg>
);
export const ChevronRight = (p: P) => (
  <Svg {...p}>
    <path d="m9 6 6 6-6 6" />
  </Svg>
);
export const ChevronLeft = (p: P) => (
  <Svg {...p}>
    <path d="m15 18-6-6 6-6" />
  </Svg>
);
export const WarningIcon = (p: P) => (
  <Svg width={1.9} {...p}>
    <path d="M12 3.5 2.8 19.5h18.4L12 3.5z" />
    <path d="M12 10v4M12 17h.01" />
  </Svg>
);
export const FilterIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 6h16M7 12h10M10 18h4" />
  </Svg>
);
