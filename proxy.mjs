export default function proxy(request) {
  const { pathname } = new URL(request.url);
  if (pathname === "/data/users.json") {
    return new Response("Not found", { status: 404 });
  }
}
