export const dynamic = "force-dynamic";
export function GET() {
  return Response.json({ demo: process.env.ACAD_DEMO === "true", currency: "USD", payments: !!process.env.STRIPE_SECRET_KEY, uploads: !!process.env.S3_BUCKET, email: !!process.env.RESEND_API_KEY });
}
