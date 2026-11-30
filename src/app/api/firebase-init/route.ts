import { webConfigForHost } from "../../../lib/firebaseWebConfig";
export function GET(request: Request) {
  return Response.json(webConfigForHost(new URL(request.url).hostname));
}
