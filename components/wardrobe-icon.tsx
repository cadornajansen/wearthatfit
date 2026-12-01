import type { ReactElement } from "react"

// Solid navigation and T-shirt paths from Remix Icon (https://remixicon.com).
const shapes = {
  top: (
    <path d="M14.5135 5.00008L17.1201 2.39348C17.5106 2.00295 18.1438 2.00295 18.5343 2.39348L22.777 6.63612C23.1675 7.02664 23.1675 7.65981 22.777 8.05033L18.9988 11.8285V21.0001C18.9988 21.5524 18.5511 22.0001 17.9988 22.0001H5.9988C5.44652 22.0001 4.9988 21.5524 4.9988 21.0001V11.8285L1.22063 8.05033C0.830103 7.65981 0.830103 7.02664 1.22063 6.63612L5.46327 2.39348C5.85379 2.00295 6.48696 2.00295 6.87748 2.39348L9.48408 5.00008H14.5135Z" />
  ),
  studio: (
    <path d="M7 3V6H3V8H7V11H10V3H7ZM12 8H21V6H12V8ZM17 13V16H21V18H17V21H14V13H17ZM12 18H3V16H12V18Z" />
  ),
  wardrobe: (
    <path d="M3 13H21V21.0025C21 21.5534 20.5551 22 20.0066 22H3.9934C3.44476 22 3 21.5537 3 21.0025V13ZM3 2.99754C3 2.44662 3.44495 2 3.9934 2H20.0066C20.5552 2 21 2.44631 21 2.99754V11H3V2.99754ZM9 5V7H15V5H9ZM9 16V18H15V16H9Z" />
  ),
  discover: (
    <path d="M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM16.5 7.5L10 10L7.5 16.5L14 14L16.5 7.5ZM12 13C11.4477 13 11 12.5523 11 12C11 11.4477 11.4477 11 12 11C12.5523 11 13 11.4477 13 12C13 12.5523 12.5523 13 12 13Z" />
  ),
  planner: (
    <path
      fillRule="evenodd"
      d="M8 2v2h8V2h2v2h2a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2V2h2ZM5 9v10h14V9H5Zm2 2h3v3H7v-3Z"
    />
  ),
  pants: (
    <path
      fillRule="evenodd"
      d="M6.5 3.8h11l1.1 15.7c0 .6-.4 1-1 1h-4l-1.6-9-1.6 9h-4c-.6 0-1-.4-1-1ZM7.5 6v1h9V6Z"
    />
  ),
  upgrade: (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m3 9 4-5h10l4 5-9 11Z" />
      <path d="M3 9h18M8.6 9 12 4l3.4 5L12 20Z" />
    </g>
  ),
}
export type WardrobeIconName = keyof typeof shapes
export function WardrobeIcon({
  name,
  size = 18,
}: {
  name: WardrobeIconName
  size?: number
}): ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      {shapes[name]}
    </svg>
  )
}
