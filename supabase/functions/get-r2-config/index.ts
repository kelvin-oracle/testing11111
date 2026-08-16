// Declare Deno global for TypeScript environment
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: any) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Only return config if environment variables are set
    const workerUrl = Deno.env.get("R2_WORKER_URL");
    const publicDomain = Deno.env.get("R2_PUBLIC_DOMAIN");

    if (!workerUrl || !publicDomain) {
      throw new Error("R2 Configuration missing on server.");
    }

    return new Response(JSON.stringify({ 
      workerUrl, 
      publicDomain 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});