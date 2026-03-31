import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { query, type } = await req.json();

    if (!query || typeof query !== 'string' || query.length > 200) {
      return new Response(
        JSON.stringify({ error: 'Invalid query' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = Deno.env.get('GOOGLE_MAPS_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'Google Maps API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build type filter
    let typeParam = '';
    if (type === 'hospital') typeParam = '&type=hospital';
    else if (type === 'clinic') typeParam = '&type=doctor';

    const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&key=${apiKey}&language=pt-BR&region=br${typeParam}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== 'OK') {
      return new Response(
        JSON.stringify({ results: [], status: data.status }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get place details for phone numbers
    const placeIds = (data.results || []).slice(0, 15).map((r: Record<string, unknown>) => r.place_id);
    
    const detailPromises = placeIds.map(async (placeId: string) => {
      try {
        const detailUrl = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=formatted_phone_number,international_phone_number&key=${apiKey}&language=pt-BR`;
        const detailRes = await fetch(detailUrl);
        const detailData = await detailRes.json();
        return {
          placeId,
          phone: detailData.result?.formatted_phone_number || detailData.result?.international_phone_number || '',
        };
      } catch {
        return { placeId, phone: '' };
      }
    });

    const details = await Promise.all(detailPromises);
    const phoneMap = new Map(details.map((d: { placeId: string; phone: string }) => [d.placeId, d.phone]));

    const results = (data.results || []).slice(0, 15).map((r: Record<string, unknown>) => {
      const types = (r.types as string[]) || [];
      const nameStr = ((r.name as string) || '').toLowerCase();
      let category = 'clinica'; // default to clinica
      if (types.includes('hospital') || nameStr.includes('hospital') || nameStr.includes('pronto atendimento') || nameStr.includes('pronto-atendimento')) {
        category = 'hospital';
      } else if (nameStr.includes('centro de diagnóstico') || nameStr.includes('centro de diagnostico') || nameStr.includes('laboratório') || nameStr.includes('laboratorio') || nameStr.includes('administra') || nameStr.includes('seguros') || nameStr.includes('corretora')) {
        category = 'clinica';
      }

      return {
        name: r.name || 'Unidade',
        address: r.formatted_address || '',
        placeId: r.place_id || '',
        rating: r.rating || 0,
        userRatingsTotal: r.user_ratings_total || 0,
        phone: phoneMap.get(r.place_id as string) || '',
        category,
        lat: (r.geometry as Record<string, Record<string, number>>)?.location?.lat || 0,
        lng: (r.geometry as Record<string, Record<string, number>>)?.location?.lng || 0,
      };
    });

    return new Response(
      JSON.stringify({ results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
