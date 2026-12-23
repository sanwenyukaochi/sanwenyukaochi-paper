export function plain(text: string, type = "text/plain") {
  return new Response(text, { headers: { "Content-Type": type + "; charset=utf-8" } });
}
