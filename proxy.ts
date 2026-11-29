import { type NextRequest } from "next/server";
import { updateSession } from "./lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Safari deve poter scaricare l’icona anche prima del login.
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico$|apple-icon\\.png$).*)"],
};