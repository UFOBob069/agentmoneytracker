import { webConfigForHost } from "../../../lib/firebaseWebConfig";
export function GET(request: Request) {
  const hostname = request.headers.get("host")?.split(":")[0].toLowerCase() ?? new URL(request.url).hostname;
  return Response.json(webConfigForHost(hostname), {headers: {Vary:"Host"}});
}
