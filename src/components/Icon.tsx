import type { CSSProperties } from "react";
const paths: Record<string, string> = {
 search: "m21 21-4.4-4.4 M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
 book: "M12 5v16 M3 3h5a4 4 0 0 1 4 2 4 4 0 0 1 4-2h5v16h-5a4 4 0 0 0-4 2 4 4 0 0 0-4-2H3Z",
 arrow: "M5 12h14 m-6-6 6 6-6 6",
 shield: "M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7Z m-4 9 3 3 5-6",
 message: "M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5Z",
 bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
 grid: "M3 3h7v7H3Z M14 3h7v7h-7Z M3 14h7v7H3Z M14 14h7v7h-7Z",
 code: "m8 6-6 6 6 6 m8-12 6 6-6 6 m-3-15-2 18",
 chart: "M4 3v18h18 M8 16v-5 m5 5V6 m5 10V9",
 check: "m5 12 4 4L19 6",
};
export default function Icon({ name = "book", className = "w-5 h-5", style }: { name?: string; className?: string; style?: CSSProperties }) {
 return <svg className={className} style={style} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.book} /></svg>;
}
