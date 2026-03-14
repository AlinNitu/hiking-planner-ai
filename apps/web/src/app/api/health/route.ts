import { fetchAPI } from "@/lib/api-client";
import { NextResponse } from "next/server";

export async function GET() {
  const data = await fetchAPI<{ status: string }>("/health");
  return NextResponse.json(data);
}
