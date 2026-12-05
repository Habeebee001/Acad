import { api } from "@/lib/api";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/auth";
async function handlePOST() { (await cookies()).delete(COOKIE); return NextResponse.json({ ok: true }); }

export const POST = api(handlePOST);
