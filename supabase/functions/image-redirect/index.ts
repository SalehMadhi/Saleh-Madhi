import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  const url = new URL(req.url);
  const fileName = url.searchParams.get("f");

  if (!fileName) {
    return new Response("Missing file parameter", { status: 400 });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const { data, error } = await supabase.storage
    .from("trial-barcodes")
    .createSignedUrl(fileName, 7200); // 2 hours

  if (error || !data?.signedUrl) {
    return new Response("File not found", { status: 404 });
  }

  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl },
  });
});
