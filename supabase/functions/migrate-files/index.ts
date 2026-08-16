

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const R2_WORKER_URL = Deno.env.get("R2_WORKER_URL");
    const R2_PUBLIC_DOMAIN = Deno.env.get("R2_PUBLIC_DOMAIN");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !R2_WORKER_URL || !R2_PUBLIC_DOMAIN) {
      throw new Error("Server Config Error: Missing required environment variables.");
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Parse request body to determine target (resources or profiles)
    let target = 'resources';
    try {
        const body = await req.json();
        if (body && body.target) target = body.target;
    } catch (e) {
        // Default to resources if no body
    }

    console.log(`[Migrate] Target: ${target}`);

    if (target === 'profiles') {
        // --- PROFILE MIGRATION LOGIC ---
        
        // 1. Fetch Candidates (Base64 images)
        const { data: candidates, error: fetchError } = await supabaseAdmin
            .from("profiles")
            .select("id, username, profile_picture")
            .ilike("profile_picture", "data:%") // Target Base64 strings
            .limit(10); // Batch size

        if (fetchError) throw fetchError;

        if (!candidates || candidates.length === 0) {
            return new Response(JSON.stringify({ success: true, migrated_count: 0, remaining_count: 0, message: "No base64 profiles found." }), {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }

        let migratedCount = 0;

        for (const profile of candidates) {
            console.log(`[Migrate-Profile] Processing ${profile.username} (${profile.id})`);
            try {
                // Decode Base64
                // Format: data:image/png;base64,......
                const parts = profile.profile_picture.split(',');
                const meta = parts[0];
                const base64Data = parts[1];
                
                const mimeType = meta.split(';')[0].split(':')[1];
                const ext = mimeType.split('/')[1] || 'jpg';
                
                const binaryStr = atob(base64Data);
                const len = binaryStr.length;
                const bytes = new Uint8Array(len);
                for (let i = 0; i < len; i++) {
                    bytes[i] = binaryStr.charCodeAt(i);
                }
                const fileBlob = new Blob([bytes], { type: mimeType });
                
                const r2Filename = `profiles/${profile.id}_${Date.now()}.${ext}`;

                // Upload to R2 via Worker
                const workerUploadUrl = `${R2_WORKER_URL.replace(/\/$/, "")}?filename=${encodeURIComponent(r2Filename)}`;
                
                const uploadResponse = await fetch(workerUploadUrl, {
                    method: "POST",
                    headers: { "Content-Type": mimeType },
                    body: fileBlob
                });

                if (!uploadResponse.ok) {
                    const errText = await uploadResponse.text();
                    throw new Error(`R2 Worker Error: ${errText}`);
                }

                // Update Database with new R2 Public URL
                const newPublicUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, "")}/${r2Filename}`;
                
                const { error: updateError } = await supabaseAdmin
                    .from("profiles")
                    .update({ profile_picture: newPublicUrl })
                    .eq("id", profile.id);

                if (updateError) throw updateError;

                migratedCount++;
                console.log(`[Migrate-Profile] Success: ${profile.id}`);

            } catch (err: any) {
                console.error(`[Migrate-Profile] Failed ${profile.id}:`, err.message);
            }
        }

        // Get Remaining Count
        const { count } = await supabaseAdmin
            .from("profiles")
            .select("*", { count: 'exact', head: true })
            .ilike("profile_picture", "data:%");

        return new Response(JSON.stringify({ 
            success: true, 
            migrated_count: migratedCount, 
            remaining_count: count 
        }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
        });

    } else if (target === 'static_photos') {
        // --- STATIC PHOTOS MIGRATION LOGIC ---
        
        // 1. Fetch Candidates (Base64 images)
        const { data: candidates, error: fetchError } = await supabaseAdmin
            .from("static_photos")
            .select("id, image_data")
            .ilike("image_data", "data:%") // Target Base64 strings
            .limit(5); // Batch size

        if (fetchError) throw fetchError;

        if (!candidates || candidates.length === 0) {
            return new Response(JSON.stringify({ success: true, migrated_count: 0, remaining_count: 0, message: "No base64 static photos found." }), {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }

        let migratedCount = 0;

        for (const photo of candidates) {
            console.log(`[Migrate-Static] Processing ${photo.id}`);
            try {
                // Decode Base64
                const parts = photo.image_data.split(',');
                const meta = parts[0];
                const base64Data = parts[1];
                
                const mimeType = meta.split(';')[0].split(':')[1];
                const ext = mimeType.split('/')[1] || 'jpg';
                
                const binaryStr = atob(base64Data);
                const len = binaryStr.length;
                const bytes = new Uint8Array(len);
                for (let i = 0; i < len; i++) {
                    bytes[i] = binaryStr.charCodeAt(i);
                }
                const fileBlob = new Blob([bytes], { type: mimeType });
                
                const r2Filename = `static/${photo.id}_${Date.now()}.${ext}`;

                // Upload to R2 via Worker
                const workerUploadUrl = `${R2_WORKER_URL.replace(/\/$/, "")}?filename=${encodeURIComponent(r2Filename)}`;
                
                const uploadResponse = await fetch(workerUploadUrl, {
                    method: "POST",
                    headers: { "Content-Type": mimeType },
                    body: fileBlob
                });

                if (!uploadResponse.ok) {
                    const errText = await uploadResponse.text();
                    throw new Error(`R2 Worker Error: ${errText}`);
                }

                // Update Database with new R2 Public URL
                const newPublicUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, "")}/${r2Filename}`;
                
                const { error: updateError } = await supabaseAdmin
                    .from("static_photos")
                    .update({ image_data: newPublicUrl })
                    .eq("id", photo.id);

                if (updateError) throw updateError;

                migratedCount++;
                console.log(`[Migrate-Static] Success: ${photo.id}`);

            } catch (err: any) {
                console.error(`[Migrate-Static] Failed ${photo.id}:`, err.message);
            }
        }

        // Get Remaining Count
        const { count } = await supabaseAdmin
            .from("static_photos")
            .select("*", { count: 'exact', head: true })
            .ilike("image_data", "data:%");

        return new Response(JSON.stringify({ 
            success: true, 
            migrated_count: migratedCount, 
            remaining_count: count 
        }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
        });

    } else {
        // --- RESOURCES MIGRATION LOGIC (Existing) ---

        // 1. Fetch Candidates (Limit 5 to prevent timeouts)
        const { data: candidates, error: fetchError } = await supabaseAdmin
        .from("resources")
        .select("*")
        .ilike("file_url", "%supabase.co%") // Target Supabase URLs
        .limit(5);

        if (fetchError) throw fetchError;

        if (!candidates || candidates.length === 0) {
            return new Response(JSON.stringify({ success: true, migrated_count: 0, message: "No Supabase files found to migrate." }), {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }

        let migratedCount = 0;

        // 2. Loop & Process
        for (const resource of candidates) {
        console.log(`[Migrate] Processing ${resource.id}: ${resource.title}`);

        try {
            // A. Download from Supabase
            const fileResponse = await fetch(resource.file_url);
            if (!fileResponse.ok) {
            console.error(`[Migrate] Download failed for ${resource.file_url}`);
            continue;
            }
            const fileBlob = await fileResponse.blob();

            // B. Determine Filename/Path
            // Expected format: .../storage/v1/object/public/[bucket]/[path]
            let r2Filename = "";
            let bucketName = "";
            let storagePath = "";

            if (resource.file_url.includes("/public/")) {
                const pathSuffix = resource.file_url.split("/public/")[1]; // e.g. "resources/CIV101/file.pdf"
                const parts = pathSuffix.split("/");
                bucketName = parts[0]; // "resources"
                storagePath = parts.slice(1).join("/"); // "CIV101/file.pdf"
                r2Filename = pathSuffix; // Keep the bucket prefix for organization in R2
            } else {
                // Fallback for weird URLs
                bucketName = "resources"; 
                const ext = resource.file_url.split('.').pop() || 'bin';
                const safeTitle = resource.title.replace(/[^a-z0-9]/gi, '_');
                r2Filename = `migrated/${resource.id}_${safeTitle}.${ext}`;
            }

            // C. Upload to R2 via Worker
            const workerUploadUrl = `${R2_WORKER_URL.replace(/\/$/, "")}?filename=${encodeURIComponent(r2Filename)}`;
            
            const uploadResponse = await fetch(workerUploadUrl, {
                method: "POST",
                headers: {
                    "Content-Type": fileBlob.type || "application/octet-stream"
                },
                body: fileBlob
            });

            if (!uploadResponse.ok) {
                const errText = await uploadResponse.text();
                throw new Error(`R2 Worker returned error: ${errText}`);
            }

            // D. Update Database with new R2 Public URL
            const newPublicUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, "")}/${r2Filename}`;
            
            const { error: updateError } = await supabaseAdmin
                .from("resources")
                .update({ file_url: newPublicUrl })
                .eq("id", resource.id);

            if (updateError) throw updateError;

            // E. Cleanup (Delete original from Supabase Storage)
            if (bucketName && storagePath) {
                const { error: removeError } = await supabaseAdmin.storage
                    .from(bucketName)
                    .remove([storagePath]);
                
                if (removeError) console.warn(`[Migrate] Cleanup warning: ${removeError.message}`);
            }

            migratedCount++;
            console.log(`[Migrate] Success: ${resource.id}`);

        } catch (err: any) {
            console.error(`[Migrate] Failed to migrate ${resource.id}:`, err.message);
        }
        }

        // 3. Get Remaining Count
        const { count } = await supabaseAdmin
            .from("resources")
            .select("*", { count: 'exact', head: true })
            .ilike("file_url", "%supabase.co%");

        return new Response(JSON.stringify({ 
            success: true, 
            migrated_count: migratedCount, 
            remaining_count: count 
        }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
        });
    }

  } catch (error: any) {
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});

