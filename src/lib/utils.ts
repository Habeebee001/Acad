export const formatRating = (value: number) => Number(value || 0).toFixed(1);
export const money = (n: number) => `$${Number(n || 0).toFixed(2)}`;
export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
export const timeAgo = (iso: string) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
export const initials = (name: string) => name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
export const stars = (rating: number) => "★".repeat(Math.round(rating)) + "☆".repeat(5 - Math.round(rating));

export const CATEGORIES = [
  { name: "Assignments", subs: ["Essay Writing", "Homework Help", "Case Studies", "Lab Reports", "Presentations"] },
  { name: "Projects", subs: ["Software Projects", "Final Year Projects", "Mobile Apps", "Web Apps", "AI / ML Projects"] },
  { name: "Research & Thesis", subs: ["Thesis Writing", "Dissertation", "Literature Review", "Data Analysis", "Research Proposals"] },
  { name: "Design & Media", subs: ["Posters & Flyers", "Presentations Design", "Infographics", "Video Editing"] },
  { name: "Business & Finance", subs: ["Business Plans", "Financial Models", "Marketing Plans", "Accounting"] },
  { name: "Engineering", subs: ["CAD Design", "Circuit Design", "Simulations", "Technical Drawings"] },
  { name: "Medicine & Health", subs: ["Case Reports", "Research Papers", "Health Projects"] },
  { name: "Law & Social Sciences", subs: ["Legal Essays", "Memos", "Sociology Projects", "Psychology"] },
];

export const DISCIPLINES = [
  "Computer Science", "Information Technology", "Software Engineering", "Data Science",
  "Engineering", "Business Administration", "Accounting & Finance", "Medicine",
  "Law", "Education", "Mass Communication", "Economics", "Mathematics",
  "Physics", "Chemistry", "Biology", "Architecture", "Agriculture", "Other",
];

export const INSTITUTION_TYPES = [
  "University", "Polytechnic", "College", "Secondary School", "Professional / Certification", "Other",
];

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Pending Payment", QUEUED: "Queued", IN_PROGRESS: "In Progress",
  DELIVERED: "Delivered", REVISION_REQUESTED: "Revision Requested", COMPLETED: "Completed",
  CANCELLED: "Cancelled", DISPUTED: "In Dispute", LATE: "Late",
};
